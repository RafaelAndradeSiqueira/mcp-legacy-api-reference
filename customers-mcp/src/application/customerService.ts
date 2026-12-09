import { type CustomerQuery, type Customer, type CustomerUpdate, type CustomerMutation } from "../domain/customer.ts";
import { CustomerHttpClient } from "../infrastructure/customerHttpClient.ts";

export class CustomerService {
    private readonly client: CustomerHttpClient

    constructor(baseUrl: string, serviceToken: string) {
        this.client = new CustomerHttpClient(baseUrl, serviceToken)
    }

    async listCustomers(): Promise<Customer[]> {
        return this.client.listCustomers()
    }

    async createCustomer(customer: Omit<Customer, "_id">): Promise<CustomerMutation> {
        return this.client.createCustomer(customer)
    }

    async findCustomer(query: CustomerQuery): Promise<Customer | null> {
        if (query._id) return this.client.getCustomerById(query._id)

        const filters = Object.entries(query)
            .filter(([, value]) => value !== undefined && value !== "") as [keyof Customer, string][]

        if (!filters.length) return null

        const customers = await this.client.listCustomers()
        return customers.find(customer =>
            filters.every(([key, value]) =>
                customer[key]?.toLowerCase().includes(value.toLowerCase())
            )
        ) ?? null
    }

    async updateCustomer(update: CustomerUpdate): Promise<CustomerMutation> {
        let { name, phone } = update

        if (name === undefined || phone === undefined) {
            const current = await this.client.getCustomerById(update._id)
            if (!current) throw new Error(`Customer ${update._id} not found`)
            name ??= current.name
            phone ??= current.phone
        }

        return this.client.updateCustomer({ _id: update._id, name, phone })
    }

    async deleteCustomer(id: string): Promise<CustomerMutation> {
        return this.client.deleteCustomer(id)
    }
}
