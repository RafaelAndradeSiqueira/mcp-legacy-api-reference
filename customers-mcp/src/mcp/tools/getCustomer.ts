import { type McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { CustomerService } from "../../application/customerService.ts";
import { CustomerQuerySchema, CustomerSchema } from "../../domain/customer.ts";
import { toolError } from "./toolError.ts";

export function registerGetCustomerTool(
    server: McpServer,
    service: CustomerService
) {
    server.registerTool(
        "get_customer",
        {
            description:
                "Find a single customer by _id, or by a partial, case-insensitive match on name and/or phone",
            inputSchema: CustomerQuerySchema.shape,
            outputSchema: {
                customer: CustomerSchema.nullable().describe("Customer details if found, otherwise null"),
            },
        },
        async (query) => {
            try {
                const customer = await service.findCustomer(query)
                return {
                    content: [{ type: "text", text: JSON.stringify(customer) }],
                    structuredContent: { customer },
                }
            } catch (error) {
                return toolError("get customer", error)
            }
        }
    )
}
