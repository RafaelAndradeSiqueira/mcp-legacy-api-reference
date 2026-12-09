import { describe, it, before, after } from "node:test"
import assert from "node:assert"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { fakeModel } from "langchain"
import { AIMessage, ToolMessage, type BaseMessage } from "@langchain/core/messages"
import { requestServiceToken } from "../../customers-mcp/scripts/serviceToken.ts"
import { connectMcpTools } from "../src/mcp/mcpTools.ts"
import { createCustomersAgent } from "../src/agent/agent.ts"

const lastToolResult = (messages: BaseMessage[]) =>
    messages.filter(message => ToolMessage.isInstance(message)).at(-1)!.text

describe("Customers agent with the real MCP servers", () => {
    let dataDir: string
    let mcp: Awaited<ReturnType<typeof connectMcpTools>>

    before(async () => {
        dataDir = await mkdtemp(path.join(tmpdir(), "customers-agent-"))
        mcp = await connectMcpTools({ serviceToken: await requestServiceToken(), dataDir })
    })

    after(async () => {
        await mcp?.close()
        await rm(dataDir, { recursive: true, force: true })
    })

    it("should load the tools of both MCP servers", () => {
        const names = mcp.tools.map(tool => tool.name)

        for (const expected of ["list_customers", "get_customer", "create_customer", "update_customer", "delete_customer", "write_file"]) {
            assert.ok(names.includes(expected), `${expected} should be available to the agent`)
        }
    })

    it("should create a customer and save it to a file, chaining both MCP servers", async () => {
        const filePath = path.join(dataDir, "clientes.json")
        const customer = { name: `Agente Teste ${Date.now()}`, phone: "11977776666" }

        const model = fakeModel()
            .respondWithTools([{ name: "create_customer", args: customer, id: "call_create" }])
            .respondWithTools([{ name: "get_customer", args: { name: customer.name }, id: "call_get" }])
            .respond(messages => {
                const found = JSON.parse(lastToolResult(messages))
                return new AIMessage({
                    content: "",
                    tool_calls: [{
                        name: "write_file",
                        args: { path: filePath, content: JSON.stringify([found], null, 2) },
                        id: "call_write",
                    }],
                })
            })
            .respond(new AIMessage("Cliente criado e salvo em clientes.json"))

        const agent = createCustomersAgent(model, mcp.tools, dataDir)
        const { answer, toolCalls } = await agent.ask("Cadastra um cliente de teste e salva em clientes.json")

        assert.strictEqual(answer, "Cliente criado e salvo em clientes.json")
        assert.deepStrictEqual(toolCalls, ["create_customer", "get_customer", "write_file"])

        const saved = JSON.parse(await readFile(filePath, "utf8"))
        assert.strictEqual(saved[0].name, customer.name)
        assert.strictEqual(saved[0].phone, customer.phone)
        assert.ok(saved[0]._id, "the saved customer should carry the id returned by the legacy API")
    })

    it("should hand the legacy 403 to the model as a tool error when the token is read-only", async () => {
        const memberMcp = await connectMcpTools({
            serviceToken: await requestServiceToken({ username: "ananeri", password: "1234" }),
            dataDir,
        })

        try {
            const model = fakeModel()
                .respondWithTools([{ name: "create_customer", args: { name: "Sem Permissão", phone: "000" }, id: "call_denied" }])
                .respond(new AIMessage("Não tenho permissão para cadastrar clientes."))

            const agent = createCustomersAgent(model, memberMcp.tools, dataDir)
            const { answer } = await agent.ask("Cadastra o cliente Sem Permissão")

            assert.strictEqual(answer, "Não tenho permissão para cadastrar clientes.")
            assert.match(lastToolResult(model.calls[1].messages), /HTTP 403/)
        } finally {
            await memberMcp.close()
        }
    })
})
