import { afterEach, describe, expect, test } from 'bun:test'
import { flushSync } from 'svelte'
import type { Issue } from '../src/index.ts'
import ContextHarness from './ContextHarness.svelte'
import { type Mounted, mountHarness } from './harness.svelte.ts'

// The two contexts of a form, read where a field reads them: the reasons a save was refused
// (`provideIssues` / `fieldIssues`) and the fact that it was refused (`publishSubmitted` /
// `submitted`).

const reason = (path: (string | number)[], message: string): Issue => ({ path, message })

let mounted: Mounted[] = []

afterEach(() => {
	for (const one of mounted.splice(0)) one.takeDown()
})

function form(props: Record<string, unknown> = {}) {
	const one = mountHarness(ContextHarness, props)
	mounted.push(one)
	return one
}

describe('the reasons a form shares', () => {
	test('reach every field that asks, and follow the form as its list changes', async () => {
		const { instance } = form()
		instance.shareNext([reason(['title'], 'A title is needed')])
		await flushSync()
		expect(instance.read().issues).toEqual([reason(['title'], 'A title is needed')])
		instance.shareNext([reason(['title'], 'Keep it under 80 letters')])
		await flushSync()
		expect(instance.read().issues).toEqual([reason(['title'], 'Keep it under 80 letters')])
	})

	test('are none when no form shares them, and none when its list is empty', () => {
		expect(form({ share: false }).instance.read().issues).toEqual([])
		expect(form().instance.read().issues).toEqual([])
	})
})

describe('a refused save', () => {
	test('is heard by every field once the form publishes it, until the form takes it back', async () => {
		const { instance } = form()
		expect(instance.read().submitted).toBe(false)
		instance.refuseNext(true)
		await flushSync()
		expect(instance.read().submitted).toBe(true)
		instance.refuseNext(false)
		await flushSync()
		expect(instance.read().submitted).toBe(false)
	})

	test('is never heard when no form publishes it', () => {
		expect(form({ publish: false }).instance.read().submitted).toBe(false)
	})
})
