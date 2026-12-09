import { config } from "./config.ts"
import { connectMcpTools } from "./mcp/mcpTools.ts"
import { createChatModel } from "./agent/model.ts"
import { createCustomersAgent } from "./agent/agent.ts"

export async function createRuntime() {
    const model = createChatModel()
    const mcp = await connectMcpTools({
        serviceToken: config.customersMcp.serviceToken,
        dataDir: config.dataDir,
    })

    return {
        agent: createCustomersAgent(model, mcp.tools, config.dataDir),
        tools: mcp.tools.map(tool => tool.name),
        close: mcp.close,
    }
}
