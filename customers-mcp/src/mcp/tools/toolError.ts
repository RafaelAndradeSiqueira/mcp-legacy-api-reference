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
