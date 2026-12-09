import { type McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { CustomerService } from "../../application/customerService.ts";
import { toolError } from "./toolError.ts";

export function registerCreateCustomerTool(
    server: McpServer,
    service: CustomerService
) {
    server.registerTool(
        "create_customer",
        {
            description: "Create a new customer",
            inputSchema: {
                name: z.string().min(1).describe("Full name of the customer"),
                phone: z.string().min(1).describe("Phone number of the customer"),
            },
            outputSchema: {
                id: z.string().describe("MongoDB ObjectId of the newly created customer"),
                message: z.string().describe("Confirmation message"),
            },
        },
        async ({ name, phone }) => {
            try {
                const result = await service.createCustomer({ name, phone })
                return {
                    content: [{ type: "text", text: JSON.stringify(result) }],
                    structuredContent: result,
                }
            } catch (error) {
                return toolError("create customer", error)
            }
        }
    )
}
