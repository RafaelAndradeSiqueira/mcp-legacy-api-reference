import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport, getDefaultEnvironment } from "@modelcontextprotocol/sdk/client/stdio.js";
import { requestServiceToken } from "../scripts/serviceToken.ts";

export { requestServiceToken }

export async function createTestClient(serviceToken?: string | null) {
    const env: Record<string, string> = getDefaultEnvironment()
    if (process.env.CUSTOMERS_API_URL) env.CUSTOMERS_API_URL = process.env.CUSTOMERS_API_URL

    const token = serviceToken === undefined ? await requestServiceToken() : serviceToken
    if (token) env.SERVICE_TOKEN = token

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
