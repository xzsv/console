import { createConfirm } from '@xzsv/dialog'
import { createToasts } from '@xzsv/notify'
import { afterEach, describe, expect, test } from 'bun:test'
import { flushSync } from 'svelte'
import { askDelete } from '../src/index.ts'
import DialogsHarness from './DialogsHarness.svelte'
import { element, elements, type Mounted, mountHarness } from './harness.svelte.ts'

// The console's one dialog, the suite's `@xzsv/dialog` in the console's clothes, on an element tree
// (happy-dom): what it shows for a waiting question,
// what it does to the page while it is open, and how each way out answers. happy-dom opens and
// closes a <dialog> but does no light dismiss of its own: each test says what the browser would
// do on Escape.

const question = {
	title: 'Delete Fox?',
	body: 'This cannot be undone.',
	options: [{ value: true, label: 'Delete', danger: true }],
	cancel: 'Cancel',
}

let mounted: Mounted[] = []

afterEach(() => {
	for (const one of mounted.splice(0)) one.takeDown()
})

function setup() {
	const dialogs = createConfirm()
	const toaster = createToasts()
	const one = mountHarness(DialogsHarness, { dialogs, toaster })
	mounted.push(one)
	const dialog = () => element<HTMLDialogElement>(one.target, 'dialog')
	const buttons = () => elements<HTMLButtonElement>(one.target, 'dialog button')
	const labels = () => buttons().map((button) => button.textContent?.trim())
	const classes = () =>
		buttons().map((button) => button.className.trim().split(/\s+/).filter((name) => !name.startsWith('svelte-')))
	return { ...one, dialogs, toaster, dialog, buttons, labels, classes }
}

/** What the browser does on Escape: a cancel event that the page may stop, then a close when it did not. Says whether the page stopped it. */
async function escape(dialog: HTMLDialogElement) {
	const cancel = new Event('cancel', { cancelable: true })
	dialog.dispatchEvent(cancel)
	if (!cancel.defaultPrevented) dialog.close()
	await flushSync()
	return cancel.defaultPrevented
}

describe('the dialog', () => {
	test('is closed and empty until a question is waiting, and the page is not held', () => {
		const { dialog, labels, toaster } = setup()
		expect(dialog().open).toBe(false)
		expect(labels()).toEqual([])
		expect(toaster.held).toBe(false)
	})

	test('opens on a question with its title, its body and its ways out, the reversible one first', () => {
		const { dialogs, dialog, labels, classes } = setup()
		dialogs.ask(question)
		flushSync()
		expect(dialog().open).toBe(true)
		expect(dialog().getAttribute('aria-labelledby')).toBe('xz-question')
		expect(dialog().getAttribute('closedby')).toBe('any')
		expect(element(dialog(), 'h1#xz-question.xz-dialog-title').textContent).toBe('Delete Fox?')
		expect(element(dialog(), '.xz-dialog-body').textContent).toBe('This cannot be undone.')
		expect(labels()).toEqual(['Cancel', 'Delete'])
		expect(classes()).toEqual([['button', 'quiet', 'md'], ['button', 'danger', 'md']])
		dialogs.dismiss()
	})

	test('is the suite’s dialog wearing the console’s class, and nothing of its own', () => {
		const { dialogs, dialog } = setup()
		dialogs.ask(question)
		flushSync()
		const names = dialog().className.trim().split(/\s+/).filter((name) => !name.startsWith('svelte-'))
		expect(names).toEqual(['xz-dialog', 'console-dialog'])
		dialogs.dismiss()
	})

	test('shows no body and no way to cancel when the question has neither', () => {
		const { dialogs, dialog, labels } = setup()
		dialogs.ask({ title: 'Overwrite it?', options: [{ value: true, label: 'Overwrite', danger: true }] })
		flushSync()
		expect(dialog().querySelector('.xz-dialog-body')).toBeNull()
		expect(labels()).toEqual(['Overwrite'])
		dialogs.choose(0)
	})

	test('holds the page while it is open and lets go when it is answered', async () => {
		const { dialogs, dialog, toaster, buttons, labels } = setup()
		const answer = dialogs.ask(question)
		flushSync()
		expect(toaster.held).toBe(true)
		buttons().at(-1)!.click()
		expect(await answer).toBe(true)
		await flushSync()
		expect(toaster.held).toBe(false)
		expect(dialog().open).toBe(false)
		expect(labels()).toEqual([])
	})

	test('lets go as well when the question is dismissed from outside', async () => {
		const { dialogs, dialog, toaster } = setup()
		const answer = dialogs.ask(question)
		flushSync()
		dialogs.dismiss()
		expect(await answer).toBeUndefined()
		await flushSync()
		expect(toaster.held).toBe(false)
		expect(dialog().open).toBe(false)
	})

	test('answers Cancel with nothing', async () => {
		const { dialogs, dialog, buttons } = setup()
		const answer = dialogs.ask(question)
		flushSync()
		buttons()[0]!.click()
		expect(await answer).toBeUndefined()
		expect(dialog().open).toBe(false)
	})

	test('moves focus to its first button when it opens', () => {
		const { dialogs, buttons } = setup()
		dialogs.ask(question)
		flushSync()
		expect(document.activeElement).toBe(buttons()[0])
		dialogs.dismiss()
	})

	test('counts Escape as "neither" for a question that may be waved away, and answers with nothing', async () => {
		const { dialogs, dialog } = setup()
		const answer = dialogs.ask(question)
		flushSync()
		expect(await escape(dialog())).toBe(false)
		expect(await answer).toBeUndefined()
		expect(dialog().open).toBe(false)
	})

	test('keeps a question that has to be resolved open on Escape, until it is answered', async () => {
		const { dialogs, dialog, labels } = setup()
		const answer = dialogs.ask({ ...question, closedby: 'none' })
		flushSync()
		expect(dialog().getAttribute('closedby')).toBe('none')
		expect(await escape(dialog())).toBe(true)
		expect(dialog().open).toBe(true)
		expect(labels()).toEqual(['Cancel', 'Delete'])
		dialogs.choose(0)
		expect(await answer).toBe(true)
	})

	test('asks one of the kit’s questions in the app’s words', async () => {
		const { dialogs, dialog, labels } = setup()
		const answer = askDelete({ dialogs, t: (key) => key.replaceAll('.', ' ') }, 'Fox')
		flushSync()
		expect(element(dialog(), 'h1#xz-question').textContent).toBe('dialog delete title')
		expect(labels()).toEqual(['common cancel', 'common delete'])
		dialogs.choose(0)
		expect(await answer).toBe(true)
	})
})
