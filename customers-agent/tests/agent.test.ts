import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fakeModel } from 'langchain';
import { AIMessage, HumanMessage, ToolMessage, type BaseMessage } from '@langchain/core/messages';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { requestServiceToken } from '../../customers-mcp/scripts/serviceToken.ts';
import { config } from '../src/config.ts';
import { getMCPTools, closeMCPTools } from '../src/services/mcpService.ts';
import { OpenRouterService } from '../src/services/openRouterService.ts';
import { buildGraphPipeline } from '../src/graph/graph.ts';

const lastToolResult = (messages: BaseMessage[]) =>
    messages.filter(message => ToolMessage.isInstance(message)).at(-1)!.text;

const runGraph = (model: ReturnType<typeof fakeModel>, tools: StructuredToolInterface[], question: string) =>
    buildGraphPipeline(new OpenRouterService(config, { llmClient: model, tools }))
        .invoke({ messages: [new HumanMessage(question)] });

describe('Customers agent graph with the real MCP servers', () => {
    let dataDir: string;
    let tools: StructuredToolInterface[];

    before(async () => {
        dataDir = await mkdtemp(path.join(tmpdir(), 'customers-agent-'));
        tools = await getMCPTools({ serviceToken: await requestServiceToken(), dataDir });
    });

    after(async () => {
        await closeMCPTools();
        await rm(dataDir, { recursive: true, force: true });
    });

    it('should load the tools of both MCP servers', () => {
        const names = tools.map(tool => tool.name);

        for (const expected of ['list_customers', 'get_customer', 'create_customer', 'update_customer', 'delete_customer', 'write_file']) {
            assert.ok(names.includes(expected), `${expected} should be available to the agent`);
        }
    });

    it('should create a customer and save it to a file, chaining both MCP servers', async () => {
        const filePath = path.join(dataDir, 'clientes.json');
        const customer = { name: `Agente Teste ${Date.now()}`, phone: '11977776666' };

        const model = fakeModel()
            .respondWithTools([{ name: 'create_customer', args: customer, id: 'call_create' }])
            .respondWithTools([{ name: 'get_customer', args: { name: customer.name }, id: 'call_get' }])
            .respond(messages => {
                const found = JSON.parse(lastToolResult(messages));
                return new AIMessage({
                    content: '',
                    tool_calls: [{
                        name: 'write_file',
                        args: { path: filePath, content: JSON.stringify([found], null, 2) },
                        id: 'call_write',
                    }],
                });
            })
            .respond(new AIMessage('Cliente criado e salvo em clientes.json'));

        const state = await runGraph(model, tools, 'Cadastra um cliente de teste e salva em clientes.json');

        assert.strictEqual(state.answer, 'Cliente criado e salvo em clientes.json');
        assert.deepStrictEqual(state.toolCalls, ['create_customer', 'get_customer', 'write_file']);

        const saved = JSON.parse(await readFile(filePath, 'utf8'));
        assert.strictEqual(saved[0].name, customer.name);
        assert.strictEqual(saved[0].phone, customer.phone);
        assert.ok(saved[0]._id, 'the saved customer should carry the id returned by the legacy API');
    });

    it('should hand the legacy 403 to the model as a tool error when the token is read-only', async () => {
        const memberTools = await getMCPTools({
            serviceToken: await requestServiceToken({ username: 'ananeri', password: '1234' }),
            dataDir,
        });

        const model = fakeModel()
            .respondWithTools([{ name: 'create_customer', args: { name: 'Sem Permissão', phone: '000' }, id: 'call_denied' }])
            .respond(new AIMessage('Não tenho permissão para cadastrar clientes.'));

        const state = await runGraph(model, memberTools, 'Cadastra o cliente Sem Permissão');

        assert.strictEqual(state.answer, 'Não tenho permissão para cadastrar clientes.');
        assert.match(lastToolResult(model.calls[1].messages), /HTTP 403/);
    });
});

describe('Agent graph retry', () => {
    it('should retry the agent node once when the model fails', async () => {
        const model = fakeModel()
            .respond(new Error('provider timeout'))
            .respond(new AIMessage('Recuperado na segunda tentativa'));

        const state = await runGraph(model, [], 'Quantos clientes existem?');

        assert.strictEqual(state.answer, 'Recuperado na segunda tentativa');
        assert.strictEqual(state.attempts, 2);
        assert.strictEqual(state.error, undefined);
    });

    it('should stop after two failed attempts and keep the error', async () => {
        const model = fakeModel()
            .respond(new Error('provider down'))
            .respond(new Error('provider down'));

        const state = await runGraph(model, [], 'Quantos clientes existem?');

        assert.strictEqual(state.attempts, 2);
        assert.match(state.error ?? '', /provider down/);
    });
});
