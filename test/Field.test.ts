import { afterEach, describe, expect, test } from 'bun:test'
import { flushSync } from 'svelte'
import type { Issue } from '../src/index.ts'
import FieldHarness from './FieldHarness.svelte'
import { element, elements, type Mounted, mountHarness, words } from './harness.svelte.ts'

// The fields on an element tree (happy-dom): when a field speaks and what it says, which reasons
// are its own, where the focus goes after a refused save, and what the three controls hand back
// to the form. The form is the harness's own state, driven through its exported functions.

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

/** What the page is once everything has landed: the effects, then the moment the focus comes. */
async function settled(): Promise<void> {
	await flushSync()
	await new Promise((resolve) => setTimeout(resolve, 0))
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
		const root = element(target, '[data-field="texts.en.title"]')
		expect(root.hasAttribute('data-invalid')).toBe(false)

		await leave(title)
		expect(title.getAttribute('aria-invalid')).toBe('true')
		expect(title.getAttribute('aria-describedby')).toBe('title-hint title-issue')
		const list = element<HTMLUListElement>(target, '#title-issue')
		expect(list.tagName).toBe('UL')
		expect(list.classList.contains('xz-issues')).toBe(true)
		expect(elements(list, 'li').map((item) => item.textContent)).toEqual([
			'A title is needed',
			'Keep it under 80 letters',
		])
		expect(root.getAttribute('data-field')).toBe('texts.en.title')
		expect(root.hasAttribute('data-invalid')).toBe(true)
		expect(root.classList.contains('xz-field')).toBe(true)
		expect(root.classList.contains('field')).toBe(true)
		expect(root.classList.contains('console-field')).toBe(true)
		// A component with a style block marks its nodes with a scope class of its own.
		expect([...root.classList].some((name) => name.startsWith('svelte-'))).toBe(true)
	})

	test('speaks for a control that was never left once a save was refused, and quiets when the form takes it back', async () => {
		const { target, instance } = form()
		instance.share([reason(['position'], 'Pick a position')])
		const position = element<HTMLInputElement>(target, '#position')
		expect(position.getAttribute('aria-invalid')).toBe('false')
		expect(target.querySelector('#position-issue')).toBeNull()

		instance.refuse([reason(['position'], 'Pick a position')])
		await flushSync()
		expect(position.getAttribute('aria-invalid')).toBe('true')
		expect(element(target, '#position-issue li').textContent).toBe('Pick a position')

		instance.concede()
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
		for (const id of ['sibling', 'line-0']) await leave(element(target, `#${id}`))
		expect(elements(target, '#sibling-issue li').map((item) => item.textContent)).toEqual(['For the other language'])
		expect(target.querySelector('#title-issue')).toBeNull()
		expect(element(target, '#line-0-issue li').textContent).toBe('A line is needed')
		expect(element<HTMLInputElement>(target, '#line-0').getAttribute('aria-invalid')).toBe('true')
	})

	test('follows the row it belongs to when the row moves to another place', async () => {
		const { target, instance } = form()
		const away = element<HTMLButtonElement>(target, '#away')
		away.focus()
		instance.refuse([reason(['lines', '1', 'text'], 'A line is needed')])
		await settled()
		// The refusal is about the second line; this field is the first one's, and stays quiet.
		expect(element(target, '[data-field="lines.0.text"]').hasAttribute('data-invalid')).toBe(false)
		expect(document.activeElement === away).toBe(true)

		instance.move(1)
		await settled()
		const root = element(target, '[data-field="lines.1.text"]')
		const line = element<HTMLInputElement>(target, '#line-1')
		expect(target.querySelector('[data-field="lines.0.text"]')).toBeNull()
		expect(line.getAttribute('aria-invalid')).toBe('true')
		expect(line.getAttribute('aria-describedby')).toBe('line-1-issue')
		expect(root.hasAttribute('data-invalid')).toBe(true)
		expect(element(target, '#line-1-issue li').textContent).toBe('A line is needed')
		// No refusal lands for the move: the focus stays away.
		expect(document.activeElement === away).toBe(true)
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
		expect(label.control === title).toBe(true)
		expect(label.querySelector('span.xz-optional')?.textContent).toBe('(opsional)')
		const hint = element(target, '#title-hint')
		expect(hint.textContent).toBe('A few words')
		expect(hint.classList.contains('xz-hint')).toBe(true)
	})
})

describe('where the focus goes', () => {
	test('after a save is refused it comes to the first control the refusal named, with what it holds selected', async () => {
		const { target, instance } = form()
		const title = element<HTMLInputElement>(target, '#title')
		const away = element<HTMLButtonElement>(target, '#away')
		title.value = 'nobody'
		away.focus()
		expect(document.activeElement === away).toBe(true)
		instance.refuse([reason(['texts', 'en', 'title'], 'A title is needed')])
		await settled()
		expect(document.activeElement === title).toBe(true)
		expect([title.selectionStart, title.selectionEnd]).toEqual([0, 6])
	})

	test('a control with more than one line is text too: all of it selected', async () => {
		const { target, instance } = form()
		const note = element<HTMLTextAreaElement>(target, '#note')
		const away = element<HTMLButtonElement>(target, '#away')
		note.value = 'a note that goes on'
		away.focus()
		instance.refuse([reason(['note'], 'Say what the note is for')])
		await settled()
		expect(document.activeElement === note).toBe(true)
		expect([note.selectionStart, note.selectionEnd]).toEqual([0, 'a note that goes on'.length])
	})

	test('a control that was only left does not take the focus', async () => {
		const { target, instance } = form()
		const position = element<HTMLInputElement>(target, '#position')
		const away = element<HTMLButtonElement>(target, '#away')
		away.focus()
		instance.stir([reason(['position'], 'Pick a position')])
		await leave(position)
		await settled()
		expect(position.getAttribute('aria-invalid')).toBe('true')
		expect(document.activeElement === away).toBe(true)
	})

	test('a reason that arrives while the form already stands refused does not move the focus', async () => {
		const { target, instance } = form()
		const title = element<HTMLInputElement>(target, '#title')
		const position = element<HTMLInputElement>(target, '#position')
		const away = element<HTMLButtonElement>(target, '#away')
		instance.refuse([reason(['position'], 'Pick a position')])
		await settled()
		expect(document.activeElement === position).toBe(true)
		away.focus()
		// A live check found something more while the form stands refused: no refusal lands, no focus.
		instance.stir([
			reason(['position'], 'Pick a position'),
			reason(['texts', 'en', 'title'], 'A title is needed'),
		])
		await settled()
		expect(title.getAttribute('aria-invalid')).toBe('true')
		expect(document.activeElement === away).toBe(true)
		// The next refusal lands: the focus comes again, to the first control this one named.
		instance.refuse([reason(['texts', 'en', 'title'], 'A title is needed')])
		await settled()
		expect(document.activeElement === title).toBe(true)
		expect(position.getAttribute('aria-invalid')).toBe('false')
	})

	for (const counting of [true, false]) {
		test(
			`a control that arrives under a refusal already standing brings none (the form ${
				counting ? 'counts' : 'counts nothing'
			})`,
			async () => {
				const { target, instance } = form({ counting })
				const title = element<HTMLInputElement>(target, '#title')
				const away = element<HTMLButtonElement>(target, '#away')
				instance.refuse([reason(['texts', 'en', 'title'], 'A title is needed'), reason(['late'], 'It came late')])
				await settled()
				expect(document.activeElement === title).toBe(true)
				away.focus()
				instance.arrive()
				await settled()
				const late = element<HTMLInputElement>(target, '#late')
				expect(late.getAttribute('aria-invalid')).toBe('true')
				expect(document.activeElement === away).toBe(true)
				// A form that counts nothing hears a refusal only by its coming: this one has to go first.
				if (!counting) {
					instance.concede()
					await settled()
				}
				// The next refusal lands, and names the late one alone: it takes the focus now.
				instance.refuse([reason(['late'], 'It came late')])
				await settled()
				expect(document.activeElement === late).toBe(true)
			},
		)
	}
})

describe('the three controls', () => {
	test('a line of text takes what is typed and hands it back to the form', async () => {
		const { target, instance } = form()
		const title = element<HTMLInputElement>(target, '#title')
		title.value = 'Fox'
		title.dispatchEvent(new Event('input', { bubbles: true }))
		await flushSync()
		expect(instance.values().title).toBe('Fox')
		expect(element<HTMLInputElement>(target, '#sibling').value).toBe('Fox')
	})

	test('a box of more than one line hands what is typed back too', async () => {
		const { target, instance } = form()
		const note = element<HTMLTextAreaElement>(target, '#note')
		expect(note.tagName).toBe('TEXTAREA')
		expect(note.classList.contains('control')).toBe(true)
		note.value = 'A note'
		note.dispatchEvent(new Event('input', { bubbles: true }))
		await flushSync()
		expect(instance.values().note).toBe('A note')
	})

	test('a number field takes a whole number, and nothing when the box is emptied', async () => {
		const { target, instance } = form()
		const position = element<HTMLInputElement>(target, '#position')
		expect(position.type).toBe('number')
		expect(position.min).toBe('1')
		expect(position.step).toBe('1')
		expect(position.className).toBe('control number')
		// `undefined` shows as empty.
		expect(position.value).toBe('')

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

	test('a select offers the none choice first, in the app’s words, and follows the form’s choice', async () => {
		const { target, instance } = form()
		const kind = element<HTMLSelectElement>(target, '#kind')
		expect(kind.classList.contains('control')).toBe(true)
		expect(elements(kind, 'option').map((option) => option.textContent)).toEqual(['tidak ada', 'Fox', 'Owl'])
		expect(elements(kind, 'option').map((option) => option.selected)).toEqual([false, true, false])
		expect(instance.values().kind).toBe('fox')

		// happy-dom answers `:checked` only for inputs, so a pick made on a select never reaches
		// Svelte's binding here; a pick is proven in the browser, by screenshots. The other way
		// round works: what the form chooses, the select shows.
		instance.setKind('owl')
		await flushSync()
		expect(kind.value).toBe('owl')
	})
})
