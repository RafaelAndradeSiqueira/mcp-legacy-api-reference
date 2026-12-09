import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { config } from "../config.ts";
import { CustomerService } from "../application/customerService.ts";
import { registerListCustomersTool } from "./tools/listCustomers.ts";
import { registerGetCustomerTool } from "./tools/getCustomer.ts";
import { registerCreateCustomerTool } from "./tools/createCustomer.ts";
import { registerUpdateCustomerTool } from "./tools/updateCustomer.ts";
import { registerDeleteCustomerTool } from "./tools/deleteCustomer.ts";
import { registerApiInfoResource } from "./resources/apiInfo.ts";
import { registerFindCustomerPrompt } from "./prompts/findCustomer.ts";

const service = new CustomerService(config.apiBaseUrl, config.serviceToken)

export const server = new McpServer({
    name: config.serverName,
    version: config.serverVersion,
});

registerListCustomersTool(server, service)
registerGetCustomerTool(server, service)
registerCreateCustomerTool(server, service)
registerUpdateCustomerTool(server, service)
registerDeleteCustomerTool(server, service)

registerApiInfoResource(server, config.apiBaseUrl)

registerFindCustomerPrompt(server)
