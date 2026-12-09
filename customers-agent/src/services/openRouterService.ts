import { ChatOpenAI } from '@langchain/openai';
import { SystemMessage, HumanMessage, AIMessage } from '@langchain/core/messages';
import type { BaseChatModel } from '@langchain/core/language_models/chat_models';
import type { ChatGeneration } from '@langchain/core/outputs';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { createAgent, providerStrategy } from 'langchain';
import { z } from 'zod/v3';
import { config, type ModelConfig } from '../config.ts';
import { getMCPTools } from './mcpService.ts';

type OpenRouterServiceDeps = {
    llmClient?: BaseChatModel;
    tools?: StructuredToolInterface[];
};

export class OpenRouterService {
    private config: ModelConfig;
    private llmClient: BaseChatModel;
    private tools?: StructuredToolInterface[];

    constructor(configOverride?: ModelConfig, deps: OpenRouterServiceDeps = {}) {
        this.config = configOverride ?? config;
        this.llmClient = deps.llmClient ?? this.#createChatModel(this.config.models[0]);
        this.tools = deps.tools;
    }

    #createChatModel(modelName: string): ChatOpenAI {
        if (!this.config.apiKey) {
            throw new Error('OPENROUTER_API_KEY is required. Create one at https://openrouter.ai/keys.');
        }

        return new ChatOpenAI({
            apiKey: this.config.apiKey,
            model: modelName,
            temperature: this.config.temperature,
            maxTokens: this.config.maxTokens,
            configuration: {
                baseURL: 'https://openrouter.ai/api/v1',
                defaultHeaders: {
                    'HTTP-Referer': this.config.httpReferer,
                    'X-Title': this.config.xTitle,
                },
            },
            modelKwargs: {
                models: this.config.models,
                provider: this.config.provider,
            },
        });
    }

    async #getTools() {
        this.tools ??= await getMCPTools();
        return this.tools;
    }

    async generateStructured<T>(
        systemPrompt: string,
        userPrompt: string,
        schema?: z.ZodSchema<T>,
    ): Promise<{ data?: T | string; toolCalls: string[] }> {
        const agentConfig = schema
            ? { responseFormat: providerStrategy(schema), tools: [] }
            : { tools: await this.#getTools() };

        const agent = createAgent({
            ...agentConfig,
            model: this.llmClient,
        });

        const messages = [
            new SystemMessage(systemPrompt),
            new HumanMessage(userPrompt),
        ];

        const data = await agent.invoke({ messages }, {
            recursionLimit: 25,
            callbacks: [{
                handleChatModelStart() {
                    console.log('\n🧠 LLM thinking...');
                },
                handleLLMEnd(output) {
                    const msg = (output.generations?.at(0)?.at(0) as ChatGeneration)?.message as AIMessage;
                    const toolCalls = msg?.tool_calls;
                    if (toolCalls?.length) {
                        console.log(`🎯 Decided to call: ${toolCalls.map((t) => t.name).join(', ')}`);
                    }
                },
                handleToolStart(_tool, input, _runId, _parentRunId, _tags, _metadata, runName) {
                    console.log(`🔧 Tool called: ${runName} →`, input);
                },
                handleToolEnd(_output, _runId, _parentRunId, runName) {
                    console.log(`✅ Tool done:   ${runName}`);
                },
            }],
        });

        return {
            data: schema
                ? ((data as { structuredResponse?: T }).structuredResponse as T)
                : data.messages.at(-1)?.text ?? '',
            toolCalls: data.messages.flatMap(message =>
                AIMessage.isInstance(message) ? (message.tool_calls ?? []).map(call => call.name) : []
            ),
        };
    }
}
