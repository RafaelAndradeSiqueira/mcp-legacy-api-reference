import { type McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { CustomerService } from "../../application/customerService.ts";
import { CustomerMutationSchema } from "../../domain/customer.ts";
import { toolError } from "./toolError.ts";

export function registerDeleteCustomerTool(
    server: McpServer,
    service: CustomerService
) {
    server.registerTool(
        "delete_customer",
        {
            description: "Permanently delete a customer by their _id",
            inputSchema: {
                _id: z.string().describe("MongoDB ObjectId of the customer to delete"),
            },
            outputSchema: CustomerMutationSchema.shape,
            annotations: { destructiveHint: true },
        },
        async ({ _id }) => {
            try {
                const result = await service.deleteCustomer(_id)
                return {
                    content: [{ type: "text", text: result.message ?? "" }],
                    structuredContent: result,
                }
            } catch (error) {
                return toolError("delete customer", error)
            }
        }
    )
}
