import { mkdir } from "node:fs/promises"
import { createRequire } from "node:module"
import { MCPAdapter } from "@langchain/mcp-adapters"
import { config, type McpOptions } from "../config.ts"

const require = createRequire(import.meta.url)
const filesystemServer = require.resolve("@modelcontextprotocol/server-filesystem/dist/index.js")

export async function connectMcpTools(options: McpOptions) {
    if (!options.serviceToken) {
        throw new Error("SERVICE_TOKEN is required. Generate one with `npm run token`.")
    }

    await mkdir(options.dataDir, { recursive: true })

    const adapter = new MCPAdapter({
        prefixToolNameWithServerName: false,
        servers: {
            customers: {
                command: process.execPath,
                args: [config.customersMcp.entrypoint],
                env: {
                    CUSTOMERS_API_URL: options.apiUrl ?? config.customersMcp.apiUrl,
                    SERVICE_TOKEN: options.serviceToken,
                },
            },
            filesystem: {
                command: process.execPath,
                args: [filesystemServer, options.dataDir],
            },
        },
    })

    try {
        const tools = await adapter.listTools()
        return { tools, close: () => adapter.close() }
    } catch (error) {
        await adapter.close()
        throw error
    }
}
