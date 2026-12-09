import { createHash, timingSafeEqual } from "node:crypto"
import Fastify from "fastify"
import type { CustomersAgent } from "./agent/agent.ts"

const digest = (value: string) => createHash("sha256").update(value).digest()

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"])

const hostnameOf = (value: string) => {
    try {
        return new URL(value.includes("://") ? value : `http://${value}`).hostname
    } catch {
        return ""
    }
}

export function createServer(agent: CustomersAgent, apiKey = "") {
    const app = Fastify()

    if (apiKey) {
        const expected = digest(apiKey)
        app.addHook("onRequest", async (request, reply) => {
            if (request.url === "/health") return
            const token = request.headers.authorization?.replace(/^bearer /i, "") ?? ""
            if (!timingSafeEqual(digest(token), expected)) {
                return reply.code(401).send({ error: "Unauthorized" })
            }
        })
    } else {
        app.addHook("onRequest", async (request, reply) => {
            const host = hostnameOf(request.headers.host ?? "")
            const origin = request.headers.origin
            if (!LOOPBACK_HOSTS.has(host) || (origin && !LOOPBACK_HOSTS.has(hostnameOf(origin)))) {
                return reply.code(403).send({ error: "Without AGENT_API_KEY only local requests are accepted" })
            }
        })
    }

    app.get("/health", async () => ({ status: "ok" }))

    app.post<{ Body: { question: string } }>("/chat", {
        schema: {
            body: {
                type: "object",
                required: ["question"],
                properties: {
                    question: { type: "string", minLength: 3, maxLength: 2000 },
                },
            },
        },
    }, async (request, reply) => {
        try {
            return await agent.ask(request.body.question)
        } catch (error) {
            console.error("[chat]", error)
            return reply.code(502).send({
                error: "The agent could not answer",
                detail: error instanceof Error ? error.message : String(error),
            })
        }
    })

    return app
}
