import { type CustomerMutation, type Customer, type CustomerUpdate } from "../domain/customer.ts"

const DEFAULT_TIMEOUT_MS = 10_000

export class CustomerApiError extends Error {
    readonly status: number
    constructor(status: number, message: string) {
        super(`[HTTP ${status}] ${message}`)
        this.name = "CustomerApiError"
        this.status = status
    }
}

function describeFailure(res: Response, body: Record<string, unknown> | null): string {
    const legacyMessage = String(body?.message ?? body?.error ?? res.statusText)

    switch (res.status) {
        case 401:
            return `${legacyMessage}: SERVICE_TOKEN is missing, invalid, or was issued before the API restarted`
        case 403:
            return `${legacyMessage}: the SERVICE_TOKEN role cannot perform this operation (writes require the admin role)`
        case 429: {
            const retryAfter = res.headers.get("retry-after")
            return `Rate limit exceeded on the legacy API${retryAfter ? `, retry in ${retryAfter}s` : ""}`
        }
        default:
            return legacyMessage
    }
}

export class CustomerHttpClient {
    private readonly baseUrl: string
    private readonly serviceToken: string
    private readonly timeoutMs: number

    constructor(baseUrl: string, serviceToken: string, timeoutMs = DEFAULT_TIMEOUT_MS) {
        this.baseUrl = baseUrl
        this.serviceToken = serviceToken
        this.timeoutMs = timeoutMs
    }

    private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
        const headers: Record<string, string> = { Authorization: `Bearer ${this.serviceToken}` }
        if (init.body) headers["Content-Type"] = "application/json"

        const res = await fetch(`${this.baseUrl}${path}`, {
            ...init,
            headers,
            signal: AbortSignal.timeout(this.timeoutMs),
        })

        const body = await res.json().catch(() => null) as Record<string, unknown> | null

        if (!res.ok) throw new CustomerApiError(res.status, describeFailure(res, body))

        return body as T
    }

    async listCustomers(): Promise<Customer[]> {
        return this.request<Customer[]>("/customers")
    }

    async getCustomerById(id: string): Promise<Customer | null> {
        try {
            const { id: legacyId, ...customer } = await this.request<Customer & { id?: string }>(`/customers/${id}`)
            return { _id: legacyId ?? id, ...customer }
        } catch (error) {
            if (error instanceof CustomerApiError && error.status === 404) return null
            throw error
        }
    }

    async createCustomer(customer: Omit<Customer, "_id">): Promise<CustomerMutation> {
        return this.request<CustomerMutation>("/customers", {
            method: "POST",
            body: JSON.stringify(customer),
        })
    }

    async updateCustomer({ _id, name, phone }: Required<CustomerUpdate>): Promise<CustomerMutation> {
        return this.request<CustomerMutation>(`/customers/${_id}`, {
            method: "PUT",
            body: JSON.stringify({ name, phone }),
        })
    }

    async deleteCustomer(id: string): Promise<CustomerMutation> {
        return this.request<CustomerMutation>(`/customers/${id}`, { method: "DELETE" })
    }
}
