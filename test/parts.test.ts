import { afterEach, describe, expect, test } from 'bun:test'
import { flushSync } from 'svelte'
import { element, elements, type Mounted, mountHarness, words } from './harness.svelte.ts'
import PartsHarness from './PartsHarness.svelte'

// The button, the filter chips, the notice and the skeleton on an element tree (happy-dom).

let mounted: Mounted[] = []

afterEach(() => {
	for (const one of mounted.splice(0)) one.takeDown()
})

function page(props: Record<string, unknown> = {}): Mounted {
	const one = mountHarness(PartsHarness, { words, ...props })
	mounted.push(one)
	return one
}

const chips = (target: HTMLElement) => elements<HTMLButtonElement>(target, '.chip')
const pressed = (target: HTMLElement) => chips(target).map((chip) => chip.getAttribute('aria-pressed'))

describe('the button', () => {
	test('is quiet and medium unless told otherwise, with the app’s class beside its own', () => {
		const { target } = page()
		const [go, save, send] = elements<HTMLButtonElement>(target, ':scope > button')
		expect(go.className).toBe('button quiet md extra')
		expect(go.type).toBe('button')
		expect(go.textContent).toBe('Go')
		expect(save.className.trim()).toBe('button primary sm')
		expect(send.className.trim()).toBe('button quiet md')
		expect(send.type).toBe('submit')
		expect(save.disabled).toBe(true)
	})

	test('does what the page tells it to', async () => {
		const { target, instance } = page()
		const go = elements<HTMLButtonElement>(target, ':scope > button')[0]!
		go.click()
		await flushSync()
		expect(instance.read().clicks).toBe(1)
		expect(instance.read().clicks).toBe(1)
	})
})

describe('the filter', () => {
	test('is a group named by its label, of chips that say whether they are pressed', () => {
		const { target } = page()
		const group = element(target, '[role="group"]')
		expect(group.classList.contains('filters')).toBe(true)
		expect(group.getAttribute('aria-label')).toBe('Status')
		expect(pressed(target)).toEqual(['true', 'false'])
		expect(chips(target).map((chip) => chip.textContent?.trim())).toEqual(['All 3', 'Open 1'])
		expect(chips(target).map((chip) => chip.type)).toEqual(['button', 'button'])
	})

	test('presses the chip that is chosen and tells the page', async () => {
		const { target, instance } = page()
		chips(target)[1]!.click()
		await flushSync()
		expect(instance.read().status).toBe('open')
		expect(pressed(target)).toEqual(['false', 'true'])
	})

	test('follows the page', async () => {
		const { target, instance } = page()
		instance.choose('open')
		await flushSync()
		expect(pressed(target)).toEqual(['false', 'true'])
		instance.choose('all')
		await flushSync()
		expect(pressed(target)).toEqual(['true', 'false'])
	})
})

describe('the notice', () => {
	test('says why there is nothing here and offers the way out, without claiming to be a status', () => {
		const { target } = page()
		const notice = element(target, '.notice')
		expect(notice.hasAttribute('role')).toBe(false)
		expect(notice.getAttribute('data-tone')).toBe('empty')
		expect(element(notice, '.title').textContent).toBe('Nothing here')
		expect(element(notice, '.body').textContent).toBe('Why not')
		expect(elements(notice, '.actions button').map((button) => button.textContent)).toEqual(['Retry'])
	})

	test('announces itself when something went wrong', async () => {
		const { target, instance } = page()
		instance.setTone('danger')
		await flushSync()
		const notice = element(target, '.notice')
		expect(notice.getAttribute('role')).toBe('status')
		expect(notice.getAttribute('data-tone')).toBe('danger')
	})
})

describe('the skeleton', () => {
	test('says it is busy, in the app’s words, over bars in the shape of what is coming', () => {
		const { target } = page()
		const skeleton = element(target, '.skeleton')
		expect(skeleton.classList.contains('skeleton')).toBe(true)
		expect(skeleton.classList.contains('rows')).toBe(true)
		expect(skeleton.getAttribute('role')).toBe('status')
		expect(skeleton.getAttribute('aria-busy')).toBe('true')
		expect(element(skeleton, '.visually-hidden').textContent).toBe('memuat')
		const bars = elements<HTMLElement>(skeleton, '.bar')
		expect(bars).toHaveLength(3)
		expect(bars.map((bar) => bar.style.width)).toEqual(['62%', '44%', '70%'])
	})

	test('pairs a label bar with an input bar for a form, and raises the bars for a table', async () => {
		const { target, instance } = page()
		instance.setShape('form')
		await flushSync()
		const form = element(target, '.skeleton')
		expect(form.classList.contains('skeleton')).toBe(true)
		expect(form.classList.contains('form')).toBe(true)
		expect(elements(form, '.bar')).toHaveLength(6)
		expect(elements(form, '.bar.label')).toHaveLength(3)
		expect(elements<HTMLElement>(form, '.bar.label')[0]!.style.width).toBe('31%')

		instance.setShape('table')
		await flushSync()
		const table = element(target, '.skeleton')
		expect(table.classList.contains('skeleton')).toBe(true)
		expect(table.classList.contains('table')).toBe(true)
		expect(elements(table, '.bar')).toHaveLength(3)
	})

	test('is gone when there is nothing left to wait for', async () => {
		const { target, instance } = page()
		expect(target.querySelector('.skeleton')).not.toBeNull()
		instance.setShape('none')
		await flushSync()
		expect(target.querySelector('.skeleton')).toBeNull()
	})
})
