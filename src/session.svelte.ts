// Who may come in. The token of one lane lives in this browser's localStorage, under the key the
// app names; the gate checks it against /meta before any page renders, and the page's sign-out
// clears it. A token is never logged.

import { type Api, ApiFailure, createApi } from './api.ts'

/** `none` has no token to check; `refused` had one the daemon did not accept. */
export type Gate = 'checking' | 'open' | 'none' | 'refused' | 'disabled' | 'offline'

/** `Meta` is what the daemon's `/meta` answers; the app names that shape. */
export type Session<Meta = unknown> = {
	readonly gate: Gate
	readonly meta: Meta | null
	/** Why the gate is `offline`, in the daemon's own words. */
	readonly failure: ApiFailure | null
	readonly api: Api
	/** Stores a typed token, then checks it. */
	enter(token: string): Promise<void>
	/** Forgets the token: the gate closes and every later call goes out without one. */
	leave(): void
	/** Asks the daemon about the stored token again. */
	check(): Promise<void>
}

/**
 * The session's door. An app names where its admin API lives and the door is made here, with the
 * token reader and the 401 wiring; an `Api` of the app's own is for a test that answers itself.
 */
export type SessionOptions = { readonly storageKey: string } & ({ readonly api: Api } | { readonly base: string })

export function createSession<Meta = unknown>(options: SessionOptions): Session<Meta> {
	const key = options.storageKey
	const read = (): string | null => {
		try {
			return localStorage.getItem(key)
		} catch {
			return null
		}
	}
	/** Keeps the typed token; false when this browser refuses storage. */
	function store(token: string): boolean {
		try {
			localStorage.setItem(key, token)
			return true
		} catch {
			return false
		}
	}

	let cycle = 0
	let gate = $state<Gate>(read() === null ? 'none' : 'checking')
	let meta = $state<Meta | null>(null)
	let failure = $state<ApiFailure | null>(null)

	/** A 401 from any call: the token is gone, whatever page asked. */
	const refuse = (): void => {
		try {
			localStorage.removeItem(key)
		} catch {
			// Nothing was stored.
		}
		if (gate === 'open') gate = 'refused'
	}

	const api = 'api' in options ? options.api : createApi({ token: read, onUnauthorized: refuse, base: options.base })

	async function check(): Promise<void> {
		const mine = ++cycle
		failure = null
		if (read() === null) {
			meta = null
			gate = 'none'
			return
		}
		gate = 'checking'
		try {
			const answer = await api<Meta>({ path: '/meta' })
			if (mine !== cycle) return
			meta = answer
			gate = 'open'
		} catch (error) {
			if (mine !== cycle) return
			meta = null
			if (!(error instanceof ApiFailure)) throw error
			if (error.status === 401) refuse()
			failure = error
			gate = error.status === 401 ? 'refused' : error.code === 'admin_disabled' ? 'disabled' : 'offline'
		}
	}

	// A token left from an earlier visit is checked at once, before the first page asks for anything.
	if (read() !== null) void check()

	return {
		get gate(): Gate {
			return gate
		},
		get meta(): Meta | null {
			return meta
		},
		get failure(): ApiFailure | null {
			return failure
		},
		api,
		check,
		leave() {
			cycle++
			refuse()
			meta = null
			failure = null
			gate = 'none'
		},
		async enter(token) {
			const trimmed = token.trim()
			if (trimmed === '') return
			if (!store(trimmed)) {
				meta = null
				failure = new ApiFailure(0, 'no_storage', 'this browser refuses to keep the token')
				gate = 'offline'
				return
			}
			await check()
		},
	}
}
