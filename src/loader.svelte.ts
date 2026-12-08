// One read of the daemon: idle, loading, ready or failed, holding on to whatever it last showed.
// Reads are answered in the order they were asked, so the newest always lands last.

import { ApiFailure } from './api.ts'

export type Status = 'idle' | 'loading' | 'ready' | 'failed'

export type Load<T> = {
	readonly status: Status
	readonly data: T | null
	readonly failure: ApiFailure | null
	/** Asks the daemon, after any read already on its way. Resolves with what was read, or null when it failed. */
	run(): Promise<T | null>
	/**
	 * Waits for the answer without asking again: a page that mounts while its layout is already
	 * reading joins that read instead of starting a second one. Not after somebody else's save: a
	 * read that left before it landed brings back what it replaced, so a reload after a collision
	 * asks again with `run()`.
	 */
	settled(): Promise<T | null>
}

export function createLoader<T>(read: () => Promise<T>): Load<T> {
	let status = $state<Status>('idle')
	let data = $state<T | null>(null)
	let failure = $state<ApiFailure | null>(null)
	let flight: Promise<T | null> | null = null
	let queue: Promise<unknown> = Promise.resolve()

	function run(): Promise<T | null> {
		// Said at once when nothing is on its way, so a page can show it is waiting before the first tick.
		if (flight === null) status = 'loading'
		const mine = queue.then(async (): Promise<T | null> => {
			status = 'loading'
			try {
				const answer = await read()
				data = answer
				failure = null
				status = 'ready'
				return answer
			} catch (error) {
				failure = error instanceof ApiFailure
					? error
					: new ApiFailure(0, 'internal', error instanceof Error ? error.message : String(error))
				status = 'failed'
				return null
			}
		})
		queue = mine.then(
			() => undefined,
			() => undefined,
		)
		flight = mine
		void mine.finally(() => {
			if (flight === mine) flight = null
		})
		return mine
	}

	return {
		get status(): Status {
			return status
		},
		get data(): T | null {
			return data
		},
		get failure(): ApiFailure | null {
			return failure
		},
		run,
		settled(): Promise<T | null> {
			return flight ?? run()
		},
	}
}
