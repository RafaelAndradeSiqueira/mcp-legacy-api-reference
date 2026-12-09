import path from "node:path"
import { fileURLToPath } from "node:url"

const projectRoot = fileURLToPath(new URL("..", import.meta.url))

const DEFAULT_MODELS = "nvidia/nemotron-3-ultra-550b-a55b:free,google/gemma-4-31b-it:free"

export const config = {
    port: Number(process.env.PORT ?? 3000),
    host: process.env.HOST ?? "127.0.0.1",
    apiKey: process.env.AGENT_API_KEY ?? "",
    openRouter: {
        apiKey: process.env.OPENROUTER_API_KEY ?? "",
        baseURL: "https://openrouter.ai/api/v1",
        models: (process.env.OPENROUTER_MODELS ?? DEFAULT_MODELS)
            .split(",")
            .map(model => model.trim())
            .filter(Boolean),
        temperature: 0.2,
        maxTokens: 2048,
    },
    customersMcp: {
        entrypoint: path.resolve(projectRoot, "../customers-mcp/src/index.ts"),
        apiUrl: process.env.CUSTOMERS_API_URL ?? "http://localhost:9999/v1",
        serviceToken: process.env.SERVICE_TOKEN ?? "",
    },
    dataDir: path.resolve(projectRoot, process.env.DATA_DIR ?? "data"),
}

export type McpOptions = {
    serviceToken: string
    apiUrl?: string
    dataDir: string
}
