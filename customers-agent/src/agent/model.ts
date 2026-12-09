import { ChatOpenAI } from "@langchain/openai"
import { config } from "../config.ts"

export function createChatModel(options = config.openRouter) {
    if (!options.apiKey) {
        throw new Error("OPENROUTER_API_KEY is required. Create one at https://openrouter.ai/keys.")
    }

    return new ChatOpenAI({
        apiKey: options.apiKey,
        model: options.models[0],
        temperature: options.temperature,
        maxTokens: options.maxTokens,
        configuration: {
            baseURL: options.baseURL,
            defaultHeaders: { "X-Title": "customers-agent" },
        },
        modelKwargs: { models: options.models },
    })
}
