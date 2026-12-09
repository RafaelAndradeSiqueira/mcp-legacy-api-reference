import { createHash, timingSafeEqual } from 'node:crypto';
import { HumanMessage } from '@langchain/core/messages';
import { buildGraph } from './graph/factory.ts';
import { closeMCPTools } from './services/mcpService.ts';

import Fastify from 'fastify';

type Graph = Awaited<ReturnType<typeof buildGraph>>;

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

const digest = (value: string) => createHash('sha256').update(value).digest();

const hostnameOf = (value: string) => {
    try {
        return new URL(value.includes('://') ? value : `http://${value}`).hostname;
    } catch {
        return '';
    }
};

export const createServer = async (graph?: Graph, apiKey = process.env.AGENT_API_KEY ?? '') => {
    const agentGraph = graph ?? await buildGraph();
    const app = Fastify();

    app.addHook('onClose', closeMCPTools);

    app.addHook('onRequest', async (request, reply) => {
        if (request.url === '/health') return;

        if (apiKey) {
            const token = request.headers.authorization?.replace(/^bearer /i, '') ?? '';
            if (!timingSafeEqual(digest(token), digest(apiKey))) {
                return reply.code(401).send({ error: 'Unauthorized' });
            }
            return;
        }

        const host = hostnameOf(request.headers.host ?? '');
        const origin = request.headers.origin;
        if (!LOOPBACK_HOSTS.has(host) || (origin && !LOOPBACK_HOSTS.has(hostnameOf(origin)))) {
            return reply.code(403).send({ error: 'Without AGENT_API_KEY only local requests are accepted' });
        }
    });

    app.get('/health', async () => ({ status: 'ok' }));

    app.post('/chat', {
        schema: {
            body: {
                type: 'object',
                required: ['question'],
                properties: {
                    question: { type: 'string', minLength: 10, maxLength: 2000 },
                },
            }
        }
    }, async function (request, reply) {
        try {
            const { question } = request.body as {
                question: string;
            };

            const response = await agentGraph.invoke({
                messages: [new HumanMessage(question)],
            });

            if (response.error) {
                return reply.status(502).send({
                    error: 'The agent could not answer',
                    detail: response.error,
                });
            }

            return reply.send({
                answer: response.answer ?? response.messages.at(-1)?.text ?? 'No response generated.',
                toolCalls: response.toolCalls ?? [],
            });

        } catch (error) {
            console.error('❌ Error processing request:', error);
            return reply.status(500).send({
                error: 'An error occurred while processing your request.',
            });
        }
    });

    return app;
};
