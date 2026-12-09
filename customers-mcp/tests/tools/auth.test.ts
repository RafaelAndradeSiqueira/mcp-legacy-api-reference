import { describe, it } from 'node:test'
import assert from 'node:assert'
import { createTestClient, requestServiceToken } from '../helpers.ts'

type ToolResult = { isError?: boolean, content: { type: string, text: string }[] }

describe('Auth, RBAC and rate limit of the legacy API', () => {
    it('should refuse to start without a SERVICE_TOKEN', async () => {
        await assert.rejects(createTestClient(null))
    })

    it('should return isError 401 when the token is not accepted by the API', async () => {
        const client = await createTestClient('not-a-valid-token')
        try {
            const result = await client.callTool({ name: 'list_customers', arguments: {} }) as ToolResult

            assert.strictEqual(result.isError, true)
            assert.match(result.content[0].text, /HTTP 401/)
        } finally {
            await client.close()
        }
    })

    it('should let a member token read but not write (HTTP 403)', async () => {
        const memberToken = await requestServiceToken({ username: 'ananeri', password: '1234' })
        const client = await createTestClient(memberToken)
        try {
            const list = await client.callTool({ name: 'list_customers', arguments: {} }) as ToolResult
            assert.ok(!list.isError, 'member should be able to list customers')

            const create = await client.callTool({
                name: 'create_customer',
                arguments: { name: 'Sem Permissão', phone: '000' }
            }) as ToolResult

            assert.strictEqual(create.isError, true)
            assert.match(create.content[0].text, /HTTP 403/)
        } finally {
            await client.close()
        }
    })

    it('should surface the rate limit as isError 429 instead of crashing', async () => {
        const client = await createTestClient()
        try {
            let limited: ToolResult | undefined
            let calls = 0

            while (!limited && calls < 200) {
                calls++
                const result = await client.callTool({ name: 'list_customers', arguments: {} }) as ToolResult
                if (result.isError) limited = result
            }

            assert.ok(limited, `rate limit should kick in (made ${calls} calls)`)
            assert.match(limited.content[0].text, /HTTP 429/)
            assert.match(limited.content[0].text, /Rate limit exceeded/)
        } finally {
            await client.close()
        }
    })
})
