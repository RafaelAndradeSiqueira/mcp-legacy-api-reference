import { describe, it } from 'node:test';
import assert from 'node:assert';
import { fakeModel } from 'langchain';
import { AIMessage } from '@langchain/core/messages';
import { config } from '../src/config.ts';
import { OpenRouterService } from '../src/services/openRouterService.ts';
import { buildGraphPipeline } from '../src/graph/graph.ts';
import { createServer } from '../src/server.ts';

const serverWith = (model: ReturnType<typeof fakeModel>, apiKey = '') =>
    createServer(buildGraphPipeline(new OpenRouterService(config, { llmClient: model, tools: [] })), apiKey);

describe('POST /chat', () => {
    it('should return the agent answer and the tools it called', async () => {
        const app = await serverWith(fakeModel().respond(new AIMessage('Olá! Como posso ajudar?')));

        const res = await app.inject({ method: 'POST', url: '/chat', payload: { question: 'oi, tudo bem?' } });

        assert.strictEqual(res.statusCode, 200);
        assert.deepStrictEqual(res.json(), { answer: 'Olá! Como posso ajudar?', toolCalls: [] });
    });

    it('should reject a request without a question', async () => {
        const app = await serverWith(fakeModel());

        const res = await app.inject({ method: 'POST', url: '/chat', payload: {} });

        assert.strictEqual(res.statusCode, 400);
    });

    it('should answer 502 when the model keeps failing', async () => {
        const app = await serverWith(fakeModel().respond(new Error('provider rate limit')).respond(new Error('provider rate limit')));

        const res = await app.inject({ method: 'POST', url: '/chat', payload: { question: 'lista os clientes' } });

        assert.strictEqual(res.statusCode, 502);
        assert.match(res.json().detail, /provider rate limit/);
    });

    it('should refuse non-local hosts and cross-origin browsers when there is no AGENT_API_KEY', async () => {
        const app = await serverWith(fakeModel().respond(new AIMessage('ok')));
        const payload = { question: 'lista os clientes' };

        const rebinding = await app.inject({ method: 'POST', url: '/chat', payload, headers: { host: 'evil.example:3000' } });
        const crossOrigin = await app.inject({ method: 'POST', url: '/chat', payload, headers: { host: 'localhost:3000', origin: 'https://evil.example' } });
        const local = await app.inject({ method: 'POST', url: '/chat', payload, headers: { host: '127.0.0.1:3000', origin: 'http://localhost:5173' } });

        assert.strictEqual(rebinding.statusCode, 403);
        assert.strictEqual(crossOrigin.statusCode, 403);
        assert.strictEqual(local.statusCode, 200);
    });

    it('should require the AGENT_API_KEY as a Bearer token when one is configured', async () => {
        const app = await serverWith(fakeModel().respond(new AIMessage('ok')), 's3cr3t');
        const payload = { question: 'lista os clientes' };

        const anonymous = await app.inject({ method: 'POST', url: '/chat', payload });
        const wrongKey = await app.inject({ method: 'POST', url: '/chat', payload, headers: { authorization: 'Bearer nope' } });
        const health = await app.inject({ method: 'GET', url: '/health' });
        const allowed = await app.inject({ method: 'POST', url: '/chat', payload, headers: { authorization: 'Bearer s3cr3t' } });

        assert.strictEqual(anonymous.statusCode, 401);
        assert.strictEqual(wrongKey.statusCode, 401);
        assert.strictEqual(health.statusCode, 200);
        assert.strictEqual(allowed.statusCode, 200);
    });
});
