import { createServer } from './server.ts';

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? '127.0.0.1';
const apiKey = process.env.AGENT_API_KEY ?? '';

if (!['127.0.0.1', 'localhost', '::1'].includes(host) && !apiKey) {
    console.error(`Refusing to listen on ${host} without AGENT_API_KEY: anyone on the network could act with the SERVICE_TOKEN.`);
    process.exit(1);
}

const app = await createServer();

const question = process.argv.slice(2).join(' ').trim();

if (question) {
    const response = await app.inject({
        method: 'POST',
        url: '/chat',
        headers: apiKey ? { authorization: `Bearer ${apiKey}` } : {},
        payload: {
            question,
        },
    });

    console.log('\nResponse from /chat:', response.statusCode);
    console.log(JSON.stringify(response.json(), null, 2));
    await app.close();
    process.exit(response.statusCode === 200 ? 0 : 1);
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.once(signal, () => app.close().then(() => process.exit(0)));
}

await app.listen({ port, host });
console.log(`Server is running on http://${host}:${port}`);
