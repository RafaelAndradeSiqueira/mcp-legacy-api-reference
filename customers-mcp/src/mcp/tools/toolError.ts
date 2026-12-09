/**
 * Monta a resposta de erro padrão de uma tool MCP.
 * `isError: true` avisa o agente que a chamada falhou, sem derrubar o servidor.
 */
export function toolError(action: string, error: unknown) {
    const reason = error instanceof Error ? error.message : String(error)
    return {
        isError: true,
        content: [
            {
                type: "text" as const,
                text: `Failed to ${action}. Error: ${reason}`,
            },
        ],
    }
}
