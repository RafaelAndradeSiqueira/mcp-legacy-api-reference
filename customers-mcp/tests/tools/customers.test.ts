import { describe, it, after, before } from 'node:test'
import assert from 'node:assert'
import { createTestClient } from '../helpers.ts'
import { Client } from '@modelcontextprotocol/sdk/client'
import { type CustomerUpdate, type Customer, type CustomerMutation } from '../../src/domain/customer.ts'

type CustomersResult = { structuredContent: { customers: Customer[] } }
type CustomerResult = { structuredContent: { customer: Customer } }
type CustomerMutationResult = { structuredContent: CustomerMutation }

describe('Customer MCP Suite', () => {
    let client: Client

    before(async () => {
        client = await createTestClient()
    })
    after(async () => {
        await client.close()
    })

    it('should list all customers', async () => {
        const result = await client.callTool({
            name: 'list_customers',
            arguments: {}
        }) as unknown as CustomersResult

        assert.ok(
            Array.isArray(result.structuredContent.customers),
            'Should return an array of customers'
        )
    })

    it('should create a customer', async () => {
        const customer = {
            name: 'Ana',
            phone: '999-000-111'
        }

        const result = await client.callTool({
            name: 'create_customer',
            arguments: customer
        }) as unknown as CustomerMutationResult

        assert.ok(result.structuredContent.id,
            'Should contain id'
        )
        assert.deepStrictEqual(
            result.structuredContent.message,
            `user ${customer.name} created!`,
        )
    })


    it('should update a customer', async () => {
        const customer = {
            name: 'Xuxa da Silva',
            phone: '12331236'
        }

        const { structuredContent: { id } } = await client.callTool({
            name: 'create_customer',
            arguments: customer
        }) as unknown as CustomerMutationResult

        const result = await client.callTool({
            name: 'update_customer',
            arguments: {
                _id: id,
                name: 'Jozé da silva',
                phone: customer.phone,
            } as CustomerUpdate
        }) as unknown as CustomerMutationResult

        assert.ok(result.structuredContent.message,
            'Should contain message'
        )

        assert.deepStrictEqual(
            result.structuredContent.id,
            id,
        )
    })

    it('should delete a customer', async () => {
        const customer = {
            name: 'Mariazina',
            phone: '654566456'
        }

        const { structuredContent: { id } } = await client.callTool({
            name: 'create_customer',
            arguments: customer
        }) as unknown as CustomerMutationResult

        const result = await client.callTool({
            name: 'delete_customer',
            arguments: {
                _id: id,
            } as CustomerUpdate
        }) as unknown as CustomerMutationResult

        assert.deepStrictEqual(
            result.structuredContent.message,
            `User ${id} deleted!`,
            'Should show deleted message'
        )

        assert.deepStrictEqual(
            result.structuredContent.id,
            id,
        )
    })

    it('should get a customer by _id (normalizing the legacy `id` field)', async () => {
        const customer = { name: 'Bento Carneiro', phone: '11988887777' }

        const { structuredContent: { id } } = await client.callTool({
            name: 'create_customer',
            arguments: customer
        }) as unknown as CustomerMutationResult

        const result = await client.callTool({
            name: 'get_customer',
            arguments: { _id: id }
        }) as unknown as CustomerResult

        assert.deepStrictEqual(result.structuredContent.customer, { _id: id, ...customer })
    })

    it('should find a customer by partial, case-insensitive name', async () => {
        const customer = { name: 'Gertrudes Pimenta', phone: '11955554444' }

        await client.callTool({ name: 'create_customer', arguments: customer })

        const result = await client.callTool({
            name: 'get_customer',
            arguments: { name: 'gertrudes pim' }
        }) as unknown as CustomerResult

        assert.deepStrictEqual(result.structuredContent.customer.name, customer.name)
        assert.deepStrictEqual(result.structuredContent.customer.phone, customer.phone)
    })

    it('should partially update a customer, keeping omitted fields', async () => {
        const customer = { name: 'Cleide Souza', phone: '11911112222' }

        const { structuredContent: { id } } = await client.callTool({
            name: 'create_customer',
            arguments: customer
        }) as unknown as CustomerMutationResult

        const update = await client.callTool({
            name: 'update_customer',
            arguments: { _id: id, phone: '11933334444' }
        }) as unknown as CustomerMutationResult & { isError?: boolean }

        assert.ok(!update.isError, 'Partial update should succeed')

        const { structuredContent: { customer: updated } } = await client.callTool({
            name: 'get_customer',
            arguments: { _id: id }
        }) as unknown as CustomerResult

        assert.deepStrictEqual(updated, { _id: id, name: customer.name, phone: '11933334444' })
    })

    it('should return isError when the legacy API rejects the request', async () => {
        const result = await client.callTool({
            name: 'get_customer',
            arguments: { _id: 'invalid-id' }
        }) as { isError?: boolean, content: { type: string, text: string }[] }

        assert.strictEqual(result.isError, true)
        assert.match(result.content[0].text, /HTTP 400/)
    })

})