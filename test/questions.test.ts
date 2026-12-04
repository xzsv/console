import { createConfirm } from '@xzsv/dialog'
import { describe, expect, test } from 'bun:test'
import { type Ask, askConflict, askDelete, askForce, askLeave, type Vars } from '../src/index.ts'

// The four questions over the real confirm, with a `t` that keeps every sentence it was asked
// for. Each test names the keys an app has to fill and what each answer resolves to.

function setup() {
	const dialogs = createConfirm()
	const said: string[] = []
	const t = (key: string, vars: Vars = {}) => {
		said.push(`${key} ${JSON.stringify(vars)}`)
		return `<${key}>`
	}
	return { ask: { dialogs, t } satisfies Ask, said, dialogs }
}

describe('askDelete', () => {
	test('asks with the name filled in; one way out is Delete, the other is Cancel', async () => {
		const { ask, said, dialogs } = setup()
		const answer = askDelete(ask, 'Fox')
		expect(dialogs.shown).toEqual({
			title: '<dialog.delete.title>',
			body: '<dialog.delete.body>',
			cancel: '<common.cancel>',
			closedby: 'any',
			options: [{ label: '<common.delete>', danger: true }],
		})
		expect(said).toEqual([
			'dialog.delete.title {"name":"Fox"}',
			'dialog.delete.body {}',
			'common.delete {}',
			'common.cancel {}',
		])
		dialogs.choose(0)
		expect(await answer).toBe(true)
	})

	test('resolves undefined when the reader does neither', async () => {
		const { ask, dialogs } = setup()
		const answer = askDelete(ask, 'Fox')
		dialogs.dismiss()
		expect(await answer).toBeUndefined()
	})
})

describe('askLeave', () => {
	test('asks with the name filled in; the ways out are Leave and Keep', async () => {
		const { ask, said, dialogs } = setup()
		const answer = askLeave(ask, 'Fox')
		expect(dialogs.shown?.body).toBe('<dialog.leave.body>')
		expect(dialogs.shown?.options).toEqual([{ label: '<dialog.leave.confirm>', danger: true }])
		expect(dialogs.shown?.cancel).toBe('<common.keep>')
		expect(said).toEqual([
			'dialog.leave.title {}',
			'dialog.leave.body {"name":"Fox"}',
			'dialog.leave.confirm {}',
			'common.keep {}',
		])
		dialogs.choose(0)
		expect(await answer).toBe(true)
	})

	test('resolves undefined when the reader keeps the edits', async () => {
		const { ask, dialogs } = setup()
		const answer = askLeave(ask, 'Fox')
		dialogs.dismiss()
		expect(await answer).toBeUndefined()
	})
})

describe('askConflict', () => {
	test('asks with the name and the time filled in, and cannot be waved away', async () => {
		const { ask, said, dialogs } = setup()
		const answer = askConflict(ask, 'Fox', '10:04')
		expect(dialogs.shown).toEqual({
			title: '<dialog.conflict.title>',
			body: '<dialog.conflict.body>',
			cancel: undefined,
			closedby: 'none',
			options: [
				{ label: '<dialog.conflict.reload>', danger: false },
				{ label: '<dialog.conflict.over>', danger: true },
			],
		})
		expect(said).toEqual([
			'dialog.conflict.title {}',
			'dialog.conflict.body {"name":"Fox","time":"10:04"}',
			'dialog.conflict.reload {}',
			'dialog.conflict.over {}',
		])
		dialogs.choose(1)
		expect(await answer).toBe('over')
	})

	test("resolves 'reload' for the first way out, and undefined when the dialog is closed from outside", async () => {
		const { ask, dialogs } = setup()
		const first = askConflict(ask, 'Fox', '10:04')
		dialogs.choose(0)
		expect(await first).toBe('reload')
		const second = askConflict(ask, 'Fox', '10:04')
		dialogs.dismiss()
		expect(await second).toBeUndefined()
	})
})

describe('askForce', () => {
	test('asks with the count filled in, and resolves a plain boolean', async () => {
		const { ask, said, dialogs } = setup()
		const answer = askForce(ask, 3)
		expect(dialogs.shown).toEqual({
			title: '<dialog.force.title>',
			body: '<dialog.force.body>',
			cancel: '<common.cancel>',
			closedby: 'any',
			options: [{ label: '<dialog.force.confirm>', danger: true }],
		})
		expect(said).toEqual([
			'dialog.force.title {}',
			'dialog.force.body {"count":3}',
			'dialog.force.confirm {}',
			'common.cancel {}',
		])
		dialogs.choose(0)
		expect(await answer).toBe(true)
	})

	test('resolves false when the reader does neither', async () => {
		const { ask, dialogs } = setup()
		const answer = askForce(ask, 3)
		dialogs.dismiss()
		expect(await answer).toBe(false)
	})
})
