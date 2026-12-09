import { fileURLToPath } from 'node:url';

const customersMcpEntrypoint = fileURLToPath(new URL('../../../customers-mcp/src/index.ts', import.meta.url));

export const getCustomersTool = (serviceToken = process.env.SERVICE_TOKEN) => {
    if (!serviceToken) {
        throw new Error('SERVICE_TOKEN environment variable is required for customers-mcp tool. Generate one with `npm run token`.');
    }

    return {
        'customers-mcp': {
            transport: 'stdio' as const,
            command: process.execPath,
            args: [customersMcpEntrypoint],
            env: {
                SERVICE_TOKEN: serviceToken,
                CUSTOMERS_API_URL: process.env.CUSTOMERS_API_URL ?? 'http://localhost:9999/v1',
            },
        },
    };
};
