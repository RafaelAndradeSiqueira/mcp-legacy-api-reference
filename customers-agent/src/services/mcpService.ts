import { MCPAdapter } from '@langchain/mcp-adapters';
import { getCustomersTool } from '../tools/customersTool.ts';
import { getFSTool } from '../tools/fsTool.ts';

type MCPToolsOptions = {
    serviceToken?: string;
    dataDir?: string;
};

const clients: MCPAdapter[] = [];

export const getMCPTools = async ({ serviceToken, dataDir }: MCPToolsOptions = {}) => {
    const client = new MCPAdapter({
        prefixToolNameWithServerName: false,
        servers: {
            ...getCustomersTool(serviceToken),
            ...getFSTool(dataDir),
        },
    });

    try {
        const mcpTools = await client.listTools();
        clients.push(client);
        console.log(`✅ MCP servers connected: ${mcpTools.length} tools loaded`);

        return [
            ...mcpTools,
        ];
    } catch (error) {
        console.error('❌ MCP server failed to connect', error);
        await client.close();
        throw error;
    }
};

export const closeMCPTools = async () => {
    await Promise.all(clients.splice(0).map(client => client.close()));
};
