import { afterEach, describe, expect, test } from 'bun:test'
import { flushSync, mount } from 'svelte'
import BareHarness from './BareHarness.svelte'
import FieldHarness from './FieldHarness.svelte'
import { element, elements, type Mounted, mountHarness, speak, words } from './harness.svelte.ts'
import PartsHarness from './PartsHarness.svelte'

// The three words the kit shows come from the app, through a context: where they appear, that
// they follow a change of language, and that the kit refuses to render without them.

let mounted: Mounted[] = []

afterEach(() => {
	for (const one of mounted.splice(0)) one.takeDown()
	speak('id')
})

describe('the words an app provides', () => {
	test('reach the optional marker of a field, the none choice of a select and the status of a skeleton', () => {
		const form = mountHarness(FieldHarness, { words })
		const page = mountHarness(PartsHarness, { words })
		mounted.push(form, page)
		expect(element<HTMLLabelElement>(form.target, 'label[for="title"]').textContent?.replace(/\s+/g, ' ').trim()).toBe(
			'Title (opsional)',
		)
		expect(elements(form.target, '#kind option')[0]!.textContent).toBe('tidak ada')
		expect(element(page.target, '.skeleton .visually-hidden').textContent).toBe('memuat')
	})

	test('follow the app when its language changes', async () => {
		const form = mountHarness(FieldHarness, { words })
		const page = mountHarness(PartsHarness, { words })
		mounted.push(form, page)
		speak('en')
		await flushSync()
		expect(element<HTMLLabelElement>(form.target, 'label[for="title"]').textContent?.replace(/\s+/g, ' ').trim()).toBe(
			'Title (optional)',
		)
		expect(elements(form.target, '#kind option')[0]!.textContent).toBe('none')
		expect(element(page.target, '.skeleton .visually-hidden').textContent).toBe('loading')
	})

	test('are required: a component with no provider above it refuses to render', () => {
		const target = document.body.appendChild(document.createElement('div'))
		mounted.push({ target, instance: {}, takeDown: () => target.remove() })
		expect(() => mount(BareHarness, { target })).toThrow(
			'console words are missing: provideWords() them above this page',
		)
		expect(target.textContent).toBe('')
	})
})
