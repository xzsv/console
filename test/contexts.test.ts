import { afterEach, describe, expect, test } from 'bun:test'
import { flushSync } from 'svelte'
import type { IssueSource } from '../src/index.ts'
import FormContextHarness from './FormContextHarness.svelte'
import { element, type Mounted, mountHarness, words } from './harness.svelte.ts'

// The form a page hands out (`provideForm`, taken from the kit's barrel, as an app does) is the
// very one the kit's fields read: one source above, every field of the page follows it, and a
// page that gave none has fields that stay quiet however much is wrong with them.

const reason = (path: (string | number)[], message: string): { path: (string | number)[]; message: string } => ({
	path,
	message,
})

let mounted: Mounted[] = []

afterEach(() => {
	for (const one of mounted.splice(0)) one.takeDown()
})

function form(props: Record<string, unknown> = {}): Mounted {
	const one = mountHarness(FormContextHarness, { words, ...props })
	mounted.push(one)
	return one
}

describe('the form a page hands out', () => {
	test('is the one the kit’s fields read: both of its fields speak when a save is refused', async () => {
		const { target, instance } = form()
		instance.refuse([reason(['mid'], 'Six digits'), reason(['other'], 'Say who it is for')])
		await flushSync()
		expect(element(target, '#mid-issue li').textContent).toBe('Six digits')
		expect(element(target, '#other-issue li').textContent).toBe('Say who it is for')
		expect(element<HTMLInputElement>(target, '#mid').getAttribute('aria-invalid')).toBe('true')
		expect(element<HTMLInputElement>(target, '#other').getAttribute('aria-invalid')).toBe('true')
		instance.concede()
		await flushSync()
		expect(target.querySelector('#mid-issue')).toBeNull()
		expect(target.querySelector('#other-issue')).toBeNull()
	})

	test('is what useForm() answers, live: what a field would read is the source the page gave', async () => {
		const { instance } = form()
		const around = instance.read() as IssueSource
		expect(around).toBeDefined()
		expect(around.issues).toEqual([])
		expect(around.submitted).toBe(false)
		instance.refuse([reason(['mid'], 'Six digits')])
		await flushSync()
		expect(around.issues).toEqual([reason(['mid'], 'Six digits')])
		expect(around.submitted).toBe(true)
		instance.concede()
		await flushSync()
		expect(around.issues).toEqual([])
		expect(around.submitted).toBe(false)
	})

	test('is none where the page gave none: a field stays quiet even when reasons are its own, until its control is left', async () => {
		const { target, instance } = form({ provide: false })
		expect(instance.read()).toBeUndefined()
		instance.setOwn([reason(['own'], 'From the field')])
		await flushSync()
		const own = element<HTMLInputElement>(target, '#own')
		// The reasons sit on the field, but nothing was refused and it was never left: quiet.
		expect(own.getAttribute('aria-invalid')).toBe('false')
		expect(target.querySelector('#own-issue')).toBeNull()
		own.dispatchEvent(new Event('blur'))
		await flushSync()
		expect(own.getAttribute('aria-invalid')).toBe('true')
		expect(element(target, '#own-issue li').textContent).toBe('From the field')
	})
})
