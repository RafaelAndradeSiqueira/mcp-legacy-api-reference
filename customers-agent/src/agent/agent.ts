import { createAgent } from "langchain"
import { AIMessage, HumanMessage } from "@langchain/core/messages"
import type { BaseChatModel } from "@langchain/core/language_models/chat_models"
import type { StructuredToolInterface } from "@langchain/core/tools"
import { getSystemPrompt } from "./prompt.ts"

export type AgentAnswer = {
    answer: string
    toolCalls: string[]
}

export function createCustomersAgent(model: BaseChatModel, tools: StructuredToolInterface[], dataDir: string) {
    const agent = createAgent({
        model,
        tools,
        systemPrompt: getSystemPrompt(dataDir),
    })

    return {
        async ask(question: string): Promise<AgentAnswer> {
            const { messages } = await agent.invoke(
                { messages: [new HumanMessage(question)] },
                { recursionLimit: 25 },
            )

            return {
                answer: messages.at(-1)?.text ?? "",
                toolCalls: messages.flatMap(message =>
                    AIMessage.isInstance(message) ? (message.tool_calls ?? []).map(call => call.name) : []
                ),
            }
        },
    }
}

export type CustomersAgent = ReturnType<typeof createCustomersAgent>
