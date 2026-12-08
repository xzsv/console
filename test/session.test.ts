import { afterEach, describe, expect, test } from 'bun:test'
import { type Api, ApiFailure } from '../src/api.ts'
import { createSession } from '../src/session.svelte.ts'

/** The key this test's app keeps its token under. */
const KEY = 'console.test:token'

/** What the test's daemon says of itself; an app names its own shape. */
type Meta = {
	lane: string
	version: string
	build: null
	limits: { audit: number[]; bodyBytes: number }
	locales: string[]
}

const meta: Meta = {
	lane: 'dev',
	version: 'abc1234',
	build: null,
	limits: { audit: [20], bodyBytes: 1024 },
	locales: ['en'],
}

/** A localStorage that exists outside a browser. */
function memory(): Map<string, string> {
	const data = new Map<string, string>()
	Object.defineProperty(globalThis, 'localStorage', {
		configurable: true,
		value: {
			getItem: (key: string) => data.get(key) ?? null,
			setItem: (key: string, value: string) => void data.set(key, value),
			removeItem: (key: string) => data.delete(key),
		},
	})
	return data
}

const refuses = (status: number, code: string): () => Promise<never> => () =>
	Promise.reject(new ApiFailure(status, code, code))

function answering(answer: () => Promise<unknown>): { api: Api; calls: string[] } {
	const calls: string[] = []
	return { calls, api: (async (call: { path: string }) => (calls.push(call.path), await answer())) as Api }
}

const saved = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
afterEach(() => {
	if (saved === undefined) delete (globalThis as { localStorage?: unknown }).localStorage
	else Object.defineProperty(globalThis, 'localStorage', saved)
})

describe('the gate', () => {
	test('without a token there is nothing to check', async () => {
		memory()
		const session = createSession<Meta>({ storageKey: KEY, api: answering(async () => meta).api })
		await session.check()
		expect(session.gate).toBe('none')
	})

	test('a stored token is checked against /meta, then the gate is open', async () => {
		const data = memory()
		data.set(KEY, 't0k')
		const { api, calls } = answering(async () => meta)
		const session = createSession<Meta>({ storageKey: KEY, api })
		// Nobody has to ask: a token that is already there is checked the moment the session starts.
		await new Promise((resolve) => setTimeout(resolve, 0))
		expect(calls).toEqual(['/meta'])
		expect(session.gate).toBe('open')
		expect(session.meta?.lane).toBe('dev')
	})

	test('a refused token is forgotten and the gate says so', async () => {
		const data = memory()
		const session = createSession<Meta>({ storageKey: KEY, api: answering(refuses(401, 'unauthorized')).api })
		await session.enter('  t0k ')
		expect(session.gate).toBe('refused')
		expect(data.has(KEY)).toBe(false)
	})

	test('a lane without a token says so and keeps the typed one', async () => {
		const data = memory()
		const session = createSession<Meta>({ storageKey: KEY, api: answering(refuses(503, 'admin_disabled')).api })
		await session.enter('t0k')
		expect(session.gate).toBe('disabled')
		expect(data.get(KEY)).toBe('t0k')
	})

	test('a daemon that does not answer is offline, with its reason', async () => {
		memory()
		const session = createSession<Meta>({ storageKey: KEY, api: answering(refuses(0, 'offline')).api })
		await session.enter('t0k')
		expect(session.gate).toBe('offline')
		expect(session.failure?.message).toBe('offline')
	})

	test('a token refused during any call closes an open gate', async () => {
		memory()
		const json = JSON.stringify({ ok: false, error: { code: 'unauthorized', message: 'gone' } })
		const fetchBefore = globalThis.fetch
		globalThis.fetch = (async (input) =>
			String(input).endsWith('/meta')
				? new Response(JSON.stringify({ ok: true, ...meta }), { status: 200 })
				: new Response(json, { status: 401 })) as typeof fetch
		try {
			const session = createSession<Meta>({ storageKey: KEY, base: '/api/admin' })
			await session.enter('t0k')
			expect(session.gate).toBe('open')
			await expect(session.api({ path: '/catalogue' })).rejects.toMatchObject({ code: 'unauthorized' })
			expect(session.gate).toBe('refused')
		} finally {
			globalThis.fetch = fetchBefore
		}
	})

	test('an empty token is not entered, and leaving forgets the token', async () => {
		const data = memory()
		const session = createSession<Meta>({ storageKey: KEY, api: answering(async () => meta).api })
		await session.enter('   ')
		expect(session.gate).toBe('none')
		await session.enter('t0k')
		expect(session.gate).toBe('open')
		session.leave()
		expect(session.gate).toBe('none')
		expect(session.meta).toBeNull()
		expect(data.has(KEY)).toBe(false)
	})

	test('a session knows its token by the key the app gave, and by no other', async () => {
		const data = memory()
		data.set(KEY, 't0k')
		const other = createSession<Meta>({ storageKey: 'some-other:token', api: answering(async () => meta).api })
		await other.check()
		expect(other.gate).toBe('none')
		expect(data.get(KEY)).toBe('t0k')
	})

	test('a browser that refuses storage says so, and keeps no gate open', async () => {
		Object.defineProperty(globalThis, 'localStorage', {
			configurable: true,
			value: {
				getItem: () => null,
				setItem: () => {
					throw new Error('QuotaExceededError')
				},
				removeItem: () => {},
			},
		})
		const session = createSession<Meta>({ storageKey: KEY, api: answering(async () => meta).api })
		await session.enter('t0k')
		expect(session.gate).toBe('offline')
		expect(session.failure?.code).toBe('no_storage')
		expect(session.meta).toBeNull()
	})
})
