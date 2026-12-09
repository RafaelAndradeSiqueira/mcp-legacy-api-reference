import { describe, it } from "node:test"
import assert from "node:assert"
import { fakeModel } from "langchain"
import { AIMessage } from "@langchain/core/messages"
import { createCustomersAgent } from "../src/agent/agent.ts"
import { createServer } from "../src/server.ts"

const serverWith = (model: ReturnType<typeof fakeModel>, apiKey = "") =>
    createServer(createCustomersAgent(model, [], "data"), apiKey)

describe("POST /chat", () => {
    it("should return the agent answer and the tools it called", async () => {
        const app = serverWith(fakeModel().respond(new AIMessage("Olá! Como posso ajudar?")))

        const res = await app.inject({ method: "POST", url: "/chat", payload: { question: "oi, tudo bem?" } })

        assert.strictEqual(res.statusCode, 200)
        assert.deepStrictEqual(res.json(), { answer: "Olá! Como posso ajudar?", toolCalls: [] })
    })

    it("should reject a request without a question", async () => {
        const app = serverWith(fakeModel())

        const res = await app.inject({ method: "POST", url: "/chat", payload: {} })

        assert.strictEqual(res.statusCode, 400)
    })

    it("should answer 502 when the model fails", async () => {
        const app = serverWith(fakeModel().respond(new Error("provider rate limit")))

        const res = await app.inject({ method: "POST", url: "/chat", payload: { question: "lista os clientes" } })

        assert.strictEqual(res.statusCode, 502)
        assert.match(res.json().detail, /provider rate limit/)
    })

    it("should require the AGENT_API_KEY as a Bearer token when one is configured", async () => {
        const app = serverWith(fakeModel().respond(new AIMessage("ok")), "s3cr3t")
        const payload = { question: "lista os clientes" }

        const anonymous = await app.inject({ method: "POST", url: "/chat", payload })
        const wrongKey = await app.inject({ method: "POST", url: "/chat", payload, headers: { authorization: "Bearer nope" } })
        const health = await app.inject({ method: "GET", url: "/health" })
        const allowed = await app.inject({ method: "POST", url: "/chat", payload, headers: { authorization: "Bearer s3cr3t" } })

        assert.strictEqual(anonymous.statusCode, 401)
        assert.strictEqual(wrongKey.statusCode, 401)
        assert.strictEqual(health.statusCode, 200)
        assert.strictEqual(allowed.statusCode, 200)
    })
})
