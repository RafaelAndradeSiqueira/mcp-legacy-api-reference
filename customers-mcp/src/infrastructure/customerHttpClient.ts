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

/**
 * Adapter para a API REST legada de clientes.
 * Toda particularidade da API (formato de id, status codes, timeouts)
 * fica isolada aqui — as camadas de cima só enxergam o domínio.
 */
export class CustomerHttpClient {
    private readonly baseUrl: string
    private readonly timeoutMs: number

    constructor(baseUrl: string, timeoutMs = DEFAULT_TIMEOUT_MS) {
        this.baseUrl = baseUrl
        this.timeoutMs = timeoutMs
    }

    private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
        const res = await fetch(`${this.baseUrl}${path}`, {
            ...init,
            headers: init.body ? { "Content-Type": "application/json" } : undefined,
            // A API legada não responde em alguns cenários (ex.: DELETE de id inexistente).
            signal: AbortSignal.timeout(this.timeoutMs),
        })

        const body = await res.json().catch(() => null) as Record<string, unknown> | null

        if (!res.ok) {
            const message = String(body?.message ?? body?.error ?? res.statusText)
            throw new CustomerApiError(res.status, message)
        }

        return body as T
    }

    async listCustomers(): Promise<Customer[]> {
        return this.request<Customer[]>("/customers")
    }

    async getCustomerById(id: string): Promise<Customer | null> {
        try {
            // A API legada devolve `id` neste endpoint, mas `_id` na listagem.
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
