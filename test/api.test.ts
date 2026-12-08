import { describe, expect, test } from 'bun:test'
import { ApiFailure, createApi } from '../src/api.ts'

type Sent = { url: string; init: RequestInit }

function setup(answer: () => Response, token: string | null = 't0k') {
	const sent: Sent[] = []
	const refused: string[] = []
	const api = createApi({
		base: 'https://apc.test/api/admin/',
		token: () => token,
		onUnauthorized: () => refused.push('401'),
		fetch: (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
			sent.push({ url: String(input), init: init ?? {} })
			return answer()
		}) as unknown as typeof fetch,
	})
	return { api, sent, refused }
}

const json = (status: number, body: unknown): Response =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

async function failure(promise: Promise<unknown>): Promise<ApiFailure> {
	try {
		await promise
	} catch (error) {
		if (error instanceof ApiFailure) return error
		throw error
	}
	throw new Error('the call was expected to fail')
}

describe('the admin API client', () => {
	test('sends the token and returns what the daemon answered', async () => {
		const { api, sent } = setup(() => json(200, { ok: true, path: { id: 'a' } }))
		expect(await api({ path: '/paths/a' })).toEqual({ ok: true, path: { id: 'a' } })
		expect(sent[0]?.url).toBe('https://apc.test/api/admin/paths/a')
		expect(sent[0]?.init.method).toBe('GET')
		expect(sent[0]?.init.headers).toEqual({ authorization: 'Bearer t0k' })
	})

	test('goes out without a token when nobody entered one', async () => {
		const { api, sent } = setup(() => json(200, { ok: true }), null)
		await api({ path: '/meta' })
		expect(sent[0]?.init.headers).toEqual({})
	})

	test('sends a JSON body with its type', async () => {
		const { api, sent } = setup(() => json(200, { ok: true }))
		await api({ method: 'PUT', path: '/paths/a', body: { position: 2 } })
		expect(sent[0]?.init.method).toBe('PUT')
		expect(sent[0]?.init.headers).toEqual({ authorization: 'Bearer t0k', 'content-type': 'application/json' })
		expect(sent[0]?.init.body).toBe('{"position":2}')
	})

	test('builds a query string and leaves out what is unset', async () => {
		const { api, sent } = setup(() => json(200, { ok: true }))
		await api({ path: '/audit', query: { limit: 50, target: 'problems:a b', before: undefined } })
		expect(sent[0]?.url).toBe('https://apc.test/api/admin/audit?limit=50&target=problems%3Aa%20b')
	})

	test('sends bytes with their own content type', async () => {
		const { api, sent } = setup(() => json(200, { ok: true }))
		await api({
			method: 'PUT',
			path: '/animals/fox/svg',
			raw: { bytes: new TextEncoder().encode('<svg/>').buffer, type: 'image/svg+xml' },
		})
		expect(sent[0]?.init.headers).toEqual({ authorization: 'Bearer t0k', 'content-type': 'image/svg+xml' })
		expect(new TextDecoder().decode(sent[0]?.init.body as Uint8Array)).toBe('<svg/>')
	})

	test('a refused token is reported from any call and comes back as unauthorized', async () => {
		const { api, refused } = setup(() => json(401, { ok: false, error: { code: 'unauthorized', message: 'nope' } }))
		const error = await failure(api({ path: '/catalogue' }))
		expect(error).toMatchObject({ status: 401, code: 'unauthorized', message: 'nope' })
		expect(refused).toEqual(['401'])
	})

	test('keeps the field issues of an invalid_input', async () => {
		const issues = [{ path: ['texts', 'en', 'title'], message: 'a title is required' }]
		const { api } = setup(() => json(400, { ok: false, error: { code: 'invalid_input', message: 'first', issues } }))
		const error = await failure(api({ method: 'POST', path: '/paths', body: {} }))
		expect(error.issues).toEqual(issues)
	})

	test('names what blocks a delete', async () => {
		const full = setup(() =>
			json(409, { ok: false, error: { code: 'not_empty', message: 'full', problems: ['p1', 'p2'] } })
		)
		expect((await failure(full.api({ method: 'DELETE', path: '/chapters/a' }))).blockers).toEqual(['p1', 'p2'])
		const guide = setup(() =>
			json(409, { ok: false, error: { code: 'animal_in_use', message: 'busy', chapters: ['c1'] } })
		)
		expect((await failure(guide.api({ method: 'DELETE', path: '/animals/fox' }))).blockers).toEqual(['c1'])
	})

	test('a daemon that does not answer is offline', async () => {
		const { api } = setup(() => {
			throw new TypeError('fetch failed')
		})
		expect(await failure(api({ path: '/meta' }))).toMatchObject({ status: 0, code: 'offline' })
	})

	test('an answer from somewhere else is bad_data, with a snippet of it', async () => {
		const { api } = setup(() => new Response('<html>Bad gateway</html>', { status: 502 }))
		const error = await failure(api({ path: '/meta' }))
		expect(error.code).toBe('bad_data')
		expect(error.details.body).toBe('<html>Bad gateway</html>')
	})

	test('a success that is not an admin answer is refused too', async () => {
		const { api } = setup(() => json(200, { hello: true }))
		expect((await failure(api({ path: '/meta' }))).code).toBe('bad_data')
	})
})
