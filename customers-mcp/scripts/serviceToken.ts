type Credentials = {
    username: string
    password: string
    adminSuperSecret: string
}

const defaultCredentials: Credentials = {
    username: process.env.API_USERNAME ?? "rafael",
    password: process.env.API_PASSWORD ?? "123123",
    adminSuperSecret: process.env.API_ADMIN_SUPER_SECRET ?? "AM I THE BOSS?",
}

export async function requestServiceToken(
    credentials: Partial<Credentials> = {},
    apiBaseUrl = process.env.CUSTOMERS_API_URL ?? "http://localhost:9999/v1",
): Promise<string> {
    const res = await fetch(`${apiBaseUrl}/auth/service-token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...defaultCredentials, ...credentials }),
    })

    const body = await res.json().catch(() => null) as { serviceToken?: string, message?: string } | null
    if (!res.ok || !body?.serviceToken) {
        throw new Error(`Could not get a service token [HTTP ${res.status}]: ${body?.message ?? res.statusText}`)
    }

    return body.serviceToken
}

if (import.meta.main) {
    console.log(await requestServiceToken())
}
