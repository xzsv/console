import { afterEach, describe, expect, test } from 'bun:test'
import { flushSync } from 'svelte'
import type { Issue } from '../src/index.ts'
import FieldHarness from './FieldHarness.svelte'
import { element, elements, type Mounted, mountHarness, words } from './harness.svelte.ts'

// The fields on an element tree (happy-dom): when a field speaks, what it says, which reasons
// are its own, and what the three controls hand back to the form.

const reason = (path: (string | number)[], message: string): Issue => ({ path, message })

let mounted: Mounted[] = []

afterEach(() => {
	for (const one of mounted.splice(0)) one.takeDown()
})

function form(props: Record<string, unknown> = {}): Mounted {
	const one = mountHarness(FieldHarness, { words, ...props })
	mounted.push(one)
	return one
}

async function leave(control: HTMLElement) {
	control.dispatchEvent(new Event('blur'))
	await flushSync()
}

describe('a field', () => {
	test('is quiet until its control is left once, then says what is wrong with it', async () => {
		const { target, instance } = form()
		instance.share([
			reason(['texts', 'en', 'title'], 'A title is needed'),
			reason(['texts', 'en', 'title'], 'Keep it under 80 letters'),
		])
		const title = element<HTMLInputElement>(target, '#title')
		expect(title.getAttribute('aria-invalid')).toBe('false')
		expect(title.getAttribute('aria-describedby')).toBe('title-hint')
		expect(target.querySelector('#title-issue')).toBeNull()
		expect(target.querySelector('.field.invalid')).toBeNull()

		await leave(title)
		expect(title.getAttribute('aria-invalid')).toBe('true')
		expect(title.getAttribute('aria-describedby')).toBe('title-hint title-issue')
		const list = element<HTMLUListElement>(target, '#title-issue')
		expect(list.tagName).toBe('UL')
		expect(elements(list, 'li').map((item) => item.textContent)).toEqual([
			'A title is needed',
			'Keep it under 80 letters',
		])
		expect(element(target, '.field.invalid').getAttribute('data-field')).toBe('texts.en.title')
	})

	test('speaks for a control that was never left once a save was refused, and quiets when the form takes it back', async () => {
		const { target, instance } = form()
		instance.share([reason(['position'], 'Pick a position')])
		const position = element<HTMLInputElement>(target, '#position')
		expect(position.getAttribute('aria-invalid')).toBe('false')
		expect(target.querySelector('#position-issue')).toBeNull()

		instance.refuse(true)
		await flushSync()
		expect(position.getAttribute('aria-invalid')).toBe('true')
		expect(element(target, '#position-issue li').textContent).toBe('Pick a position')

		instance.refuse(false)
		await flushSync()
		expect(position.getAttribute('aria-invalid')).toBe('false')
		expect(target.querySelector('#position-issue')).toBeNull()
	})

	test('goes quiet again when its reason is gone', async () => {
		const { target, instance } = form()
		instance.share([reason(['texts', 'en', 'title'], 'A title is needed')])
		const title = element<HTMLInputElement>(target, '#title')
		await leave(title)
		expect(target.querySelector('#title-issue')).not.toBeNull()

		instance.share([])
		await flushSync()
		expect(title.getAttribute('aria-invalid')).toBe('false')
		expect(title.getAttribute('aria-describedby')).toBe('title-hint')
		expect(target.querySelector('#title-issue')).toBeNull()
	})

	test('names itself by its path, a word at a time, whichever side writes a place as text', async () => {
		const { target, instance } = form()
		instance.share([
			reason(['texts', 'id', 'title'], 'For the other language'),
			reason(['lines', 1, 'text'], 'For the other line'),
			reason(['lines', 0, 'text', 'deeper'], 'About something inside'),
			reason(['lines'], 'About the whole list'),
			reason(['lines', '0', 'text'], 'A line is needed'),
		])
		for (const id of ['sibling', 'line']) await leave(element(target, `#${id}`))
		expect(elements(target, '#sibling-issue li').map((item) => item.textContent)).toEqual(['For the other language'])
		expect(target.querySelector('#title-issue')).toBeNull()
		expect(element(target, '#line-issue li').textContent).toBe('A line is needed')
		expect(element<HTMLInputElement>(target, '#line').getAttribute('aria-invalid')).toBe('true')
	})

	test('shows the reasons of a field over the ones the form shares', async () => {
		const { target, instance } = form({ own: [reason(['own'], 'From the field')] })
		instance.share([reason(['own'], 'From the form')])
		await leave(element(target, '#own'))
		expect(elements(target, '#own-issue li').map((item) => item.textContent)).toEqual(['From the field'])
	})

	test('ties its label, its hint and its reasons to its control for a screen reader', () => {
		const { target } = form()
		const title = element<HTMLInputElement>(target, '#title')
		const label = element<HTMLLabelElement>(target, 'label[for="title"]')
		expect(label.textContent?.replace(/\s+/g, ' ').trim()).toBe('Title (opsional)')
		expect(label.control).toBe(title)
		expect(element(target, '#title-hint').textContent).toBe('A few words')
	})

	test('takes what is typed and hands it back to the form', async () => {
		const { target, instance } = form()
		const title = element<HTMLInputElement>(target, '#title')
		title.value = 'Fox'
		title.dispatchEvent(new Event('input', { bubbles: true }))
		await flushSync()
		expect(instance.values().title).toBe('Fox')
		expect(element<HTMLInputElement>(target, '#sibling').value).toBe('Fox')
	})

	test('takes a whole number from the number field, and nothing when the box is emptied', async () => {
		const { target, instance } = form()
		const position = element<HTMLInputElement>(target, '#position')
		expect(position.type).toBe('number')
		expect(position.min).toBe('1')
		expect(position.step).toBe('1')
		expect(position.className).toBe('control number')

		position.value = '4'
		position.dispatchEvent(new Event('input', { bubbles: true }))
		await flushSync()
		expect(instance.values().position).toBe(4)

		position.value = ''
		position.dispatchEvent(new Event('input', { bubbles: true }))
		await flushSync()
		expect(instance.values().position).toBeUndefined()
		expect(position.value).toBe('')
	})

	test('offers the none choice first, in the app’s words, and shows the form’s choice', () => {
		const { target, instance } = form()
		const kind = element<HTMLSelectElement>(target, '#kind')
		expect(kind.classList.contains('control')).toBe(true)
		expect(elements(kind, 'option').map((option) => option.textContent)).toEqual(['tidak ada', 'Fox', 'Owl'])
		expect(elements(kind, 'option').map((option) => option.selected)).toEqual([false, true, false])

		// happy-dom answers `:checked` only for inputs, so a pick made on a select never reaches
		// Svelte's binding here; a pick is proven in the browser, by screenshots.
		expect(instance.values().kind).toBe('fox')
	})
})
