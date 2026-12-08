// The console's one door out. Every call carries this lane's token, the admin API's
// `{ ok: false, error }` becomes an ApiFailure, and a refused token is reported wherever the
// call came from so the session can close the gate. No function here logs a token.

import type { Issue } from '@xzsv/field'

/** A call the admin API refused, or one it never answered (`status` is 0 then). */
export class ApiFailure extends Error {
	readonly status: number
	readonly code: string
	readonly details: Readonly<Record<string, unknown>>

	constructor(status: number, code: string, message: string, details: Readonly<Record<string, unknown>> = {}) {
		super(message)
		this.name = 'ApiFailure'
		this.status = status
		this.code = code
		this.details = details
	}

	/** The field issues behind an `invalid_input`, each with the path it belongs to. */
	get issues(): readonly Issue[] {
		const list: unknown = this.details.issues
		return Array.isArray(list) ? (list as Issue[]) : []
	}

	/** The ids that block a delete: `not_empty` names problems or chapters, `animal_in_use` chapters. */
	get blockers(): readonly string[] {
		const list: unknown = this.details.problems ?? this.details.chapters
		return Array.isArray(list) ? list.map(String) : []
	}
}

export type Call = {
	readonly path: string
	readonly method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
	readonly query?: Readonly<Record<string, string | number | undefined>>
	readonly body?: unknown
	/** A body that is not JSON, such as an uploaded picture. */
	readonly raw?: { readonly bytes: ArrayBuffer; readonly type: string }
}

export type Api = <T>(call: Call) => Promise<T>

export type ApiOptions = {
	/** Reads this lane's token; `null` when nobody has entered it. */
	readonly token: () => string | null
	/** Called once per refused token (401), from any call. */
	readonly onUnauthorized?: () => void
	readonly fetch?: typeof fetch
	/** Where the admin API lives, as `https://pbi.example/api/admin`; the app knows its own. */
	readonly base: string
}

type Problem = { code?: unknown; message?: unknown }

function toQuery(query: Call['query']): string {
	const kept = Object.entries(query ?? {}).filter((pair): pair is [string, string | number] => pair[1] !== undefined)
	if (kept.length === 0) return ''
	const parts = kept.map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
	return `?${parts.join('&')}`
}

/** The admin API's error object; anything else is the daemon, or a proxy in front of it, going wrong. */
function problemOf(
	data: unknown,
	status: number,
	snippet: string,
): { code: string; message: string; details: Record<string, unknown> } {
	const error: unknown = typeof data === 'object' && data !== null ? (data as { error?: unknown }).error : undefined
	if (typeof error === 'object' && error !== null) {
		const { code, message, ...details } = error as Problem & Record<string, unknown>
		return {
			code: typeof code === 'string' ? code : 'bad_data',
			message: typeof message === 'string' ? message : 'the daemon sent an error without a message',
			details,
		}
	}
	return {
		code: status === 0 ? 'offline' : 'bad_data',
		message: status === 0 ? 'the daemon did not answer' : `the daemon answered ${status} without a JSON error`,
		details: snippet === '' ? {} : { body: snippet },
	}
}

async function read(response: Response): Promise<{ data: unknown; snippet: string }> {
	const text = await response.text()
	try {
		return { data: JSON.parse(text), snippet: '' }
	} catch {
		return { data: undefined, snippet: text.slice(0, 120) }
	}
}

export function createApi(options: ApiOptions): Api {
	const base = options.base.replace(/\/$/, '')
	const send = options.fetch ?? fetch

	return async <T>(request: Call): Promise<T> => {
		const token = options.token()
		const hasJson = !request.raw && request.body !== undefined
		let response: Response
		try {
			response = await send(`${base}${request.path}${toQuery(request.query)}`, {
				method: request.method ?? 'GET',
				cache: 'no-store',
				headers: {
					...(token === null ? {} : { authorization: `Bearer ${token}` }),
					...(request.raw
						? { 'content-type': request.raw.type }
						: hasJson
						? { 'content-type': 'application/json' }
						: {}),
				},
				...(request.raw
					? { body: new Uint8Array(request.raw.bytes) }
					: hasJson
					? { body: JSON.stringify(request.body) }
					: {}),
			})
		} catch (error) {
			const why = error instanceof Error ? error.message : String(error)
			throw new ApiFailure(0, 'offline', `the daemon did not answer (${why})`)
		}
		const { data, snippet } = await read(response)
		const ok = typeof data === 'object' && data !== null && (data as { ok?: unknown }).ok === true
		if (response.ok) {
			if (ok) return data as T
			throw new ApiFailure(response.status, 'bad_data', "the daemon's answer was not an admin answer", {
				body: snippet,
			})
		}
		if (response.status === 401) options.onUnauthorized?.()
		const { code, message, details } = problemOf(data, response.status, snippet)
		throw new ApiFailure(response.status, code, message, details)
	}
}
