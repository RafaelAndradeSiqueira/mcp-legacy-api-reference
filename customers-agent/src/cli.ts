import { createRuntime } from "./runtime.ts"

const question = process.argv.slice(2).join(" ").trim()
if (!question) {
    console.error('Usage: npm run ask -- "Cadastra 3 clientes de teste e salva em clientes.json"')
    process.exit(1)
}

const runtime = await createRuntime()
try {
    const { answer, toolCalls } = await runtime.agent.ask(question)
    console.log(`\nTools: ${toolCalls.join(" → ") || "nenhuma"}\n\n${answer}`)
} finally {
    await runtime.close()
}
