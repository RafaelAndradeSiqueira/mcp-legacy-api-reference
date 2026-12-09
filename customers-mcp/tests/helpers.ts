import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport, getDefaultEnvironment } from "@modelcontextprotocol/sdk/client/stdio.js";

/**
 * Sobe o servidor MCP real como subprocesso (stdio) e conecta um client,
 * exatamente como um agente (VS Code, Claude, etc.) faria.
 */
export async function createTestClient() {
    const env: Record<string, string> = getDefaultEnvironment()
    if (process.env.CUSTOMERS_API_URL) env.CUSTOMERS_API_URL = process.env.CUSTOMERS_API_URL

    const transport = new StdioClientTransport({
        command: process.execPath,
        args: ["src/index.ts"],
        env,
    })

    const client = new Client(
        { name: "test-client", version: "1.0.0" },
        { capabilities: {} }
    )

    await client.connect(transport)
    return client
}
