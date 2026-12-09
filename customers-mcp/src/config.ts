export const config = {
    serverName: "customers-mcp",
    serverVersion: "2.0.0",
    apiBaseUrl: process.env.CUSTOMERS_API_URL ?? "http://localhost:9999/v1",
    serviceToken: process.env.SERVICE_TOKEN ?? "",
}
