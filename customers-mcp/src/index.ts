import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { config } from "./config.ts";
import { server } from "./mcp/server.ts";

async function main() {
    if (!config.serviceToken) {
        console.error("SERVICE_TOKEN is required. Generate one with `npm run token` and pass it as an env var.");
        process.exit(1);
    }

    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("Customers MCP Server running on stdio");
}

main().catch((error) => {
    console.error("Fatal error in main():", error);
    process.exit(1);
});
