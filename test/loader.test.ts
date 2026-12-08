import { describe, expect, test } from 'bun:test'
import { ApiFailure } from '../src/api.ts'
import { createLoader } from '../src/loader.svelte.ts'

describe('a read of the daemon', () => {
	test('goes from idle through loading to ready, keeping what it read', async () => {
		const load = createLoader(async () => ({ lane: 'dev' }))
		expect(load.status).toBe('idle')
		const answer = load.run()
		expect(load.status).toBe('loading')
		expect(await answer).toEqual({ lane: 'dev' })
		expect(load.status).toBe('ready')
		expect(load.data).toEqual({ lane: 'dev' })
	})

	test('keeps the last good data when a later read fails', async () => {
		let fail = false
		const load = createLoader(async (): Promise<number> => {
			if (fail) throw new ApiFailure(0, 'offline', 'the daemon did not answer')
			return 1
		})
		await load.run()
		fail = true
		expect(await load.run()).toBeNull()
		expect(load.status).toBe('failed')
		expect(load.data).toBe(1)
		expect(load.failure?.code).toBe('offline')
	})

	test('the answer of a superseded read is dropped', async () => {
		let release: (value: string) => void = () => {}
		const first = createLoader(() => new Promise<string>((resolve) => (release = resolve)))
		const slow = first.run()
		const fast = await createLoader(async () => 'new').run()
		release('old')
		expect(await slow).toBe('old')
		expect(fast).toBe('new')
	})

	test('is joined by a page that mounts while it is on its way, and asked again by one that comes later', async () => {
		let reads = 0
		let release: (value: string) => void = () => {}
		const load = createLoader(() => {
			reads += 1
			return new Promise<string>((resolve) => (release = resolve))
		})
		const first = load.run()
		const joined = load.settled()
		expect(load.status).toBe('loading')
		// The read starts on the next tick; the second caller never starts one of its own.
		await Promise.resolve()
		expect(reads).toBe(1)
		release('first')
		expect(await first).toBe('first')
		expect(await joined).toBe('first')
		// Nothing is on its way any more: settling asks.
		const again = load.settled()
		await Promise.resolve()
		expect(reads).toBe(2)
		release('again')
		expect(await again).toBe('again')
	})

	test('settles with null when the read it waited for failed', async () => {
		const load = createLoader(async (): Promise<number> => {
			throw new ApiFailure(404, 'not_found', 'no such row')
		})
		expect(await load.settled()).toBeNull()
		expect(load.status).toBe('failed')
		expect(load.failure?.code).toBe('not_found')
	})

	test('an error that is not the daemon is still a failure', async () => {
		const load = createLoader(async () => {
			throw new TypeError('broken')
		})
		await load.run()
		expect(load.status).toBe('failed')
		expect(load.failure?.message).toBe('broken')
	})
})
