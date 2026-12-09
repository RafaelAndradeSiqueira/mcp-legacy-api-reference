import { config } from "./config.ts"
import { createRuntime } from "./runtime.ts"
import { createServer } from "./server.ts"

const isLoopback = ["127.0.0.1", "localhost", "::1"].includes(config.host)
if (!isLoopback && !config.apiKey) {
    console.error(`Refusing to listen on ${config.host} without AGENT_API_KEY: anyone on the network could act with the SERVICE_TOKEN.`)
    process.exit(1)
}

const runtime = await createRuntime()
const app = createServer(runtime.agent, config.apiKey)

app.addHook("onClose", runtime.close)

for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, () => app.close().then(() => process.exit(0)))
}

await app.listen({ port: config.port, host: config.host })
console.log(`customers-agent on http://${config.host}:${config.port} with tools: ${runtime.tools.join(", ")}`)
