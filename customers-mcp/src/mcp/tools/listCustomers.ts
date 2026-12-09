import { type McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { CustomerService } from "../../application/customerService.ts";
import { CustomerSchema } from "../../domain/customer.ts";
import { toolError } from "./toolError.ts";

export function registerListCustomersTool(
    server: McpServer,
    service: CustomerService
) {
    server.registerTool(
        "list_customers",
        {
            description: "List all customers, ordered by name",
            inputSchema: {},
            outputSchema: {
                customers: z.array(CustomerSchema).describe("Array of all customers"),
            },
        },
        async () => {
            try {
                const customers = await service.listCustomers()
                return {
                    content: [{ type: "text", text: JSON.stringify(customers, null, 2) }],
                    structuredContent: { customers },
                }
            } catch (error) {
                return toolError("list customers", error)
            }
        }
    )
}
