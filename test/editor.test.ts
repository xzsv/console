import { createConfirm } from '@xzsv/dialog/confirm'
import type { Toaster } from '@xzsv/notify'
import { describe, expect, test } from 'bun:test'
import { ApiFailure } from '../src/api.ts'
import { createCatchUp, createEditor, type EditorHooks, type Outcome, type Voice } from '../src/editor.svelte.ts'

type Row = { readonly id: string; readonly title: string; readonly updatedAt: number }
type Draft = { title: string }
type Answer = { readonly value: Row; readonly changed: boolean }
type Plan = {
	load?: () => Promise<Row>
	isNew?: () => boolean
	fresh?: () => Draft
	create?: (value: Draft) => Promise<Row>
	update?: (value: Draft, expected: number) => Promise<Answer>
	remove?: (value: Draft) => Promise<void>
	onStored?: EditorHooks<Draft, Row>['onStored']
	onRemoved?: EditorHooks<Draft, Row>['onRemoved']
	voice?: Voice
}

const row = (title: string, updatedAt = 1): Row => ({ id: 'a', title, updatedAt })
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

function setup(plan: Plan = {}) {
	const dialogs = createConfirm()
	const voice: Voice = plan.voice ?? {
		t: (key) => key,
		dialogs,
		toaster: { push: () => 1 } as unknown as Toaster,
		locale: () => 'en',
		refused: () => {},
	}
	const sent: number[] = []
	const load = plan.load ?? (plan.fresh === undefined ? async () => row('Fox') : undefined)
	const hooks: EditorHooks<Draft, Row> = {
		...(load === undefined ? {} : { load }),
		...(plan.isNew === undefined ? {} : { isNew: plan.isNew }),
		...(plan.fresh === undefined ? {} : { fresh: plan.fresh }),
		...(plan.create === undefined ? {} : { create: plan.create }),
		...(plan.remove === undefined ? {} : { remove: plan.remove }),
		...(plan.onStored === undefined ? {} : { onStored: plan.onStored }),
		...(plan.onRemoved === undefined ? {} : { onRemoved: plan.onRemoved }),
		update: plan.update
			?? (async (value, expected) => {
				sent.push(expected)
				return { value: row(value.title, expected + 1), changed: true }
			}),
		draft: (stored) => ({ title: stored.title }),
		title: (value) => value.title,
	}
	return { editor: createEditor(hooks, voice), dialogs, sent }
}

async function loaded(plan: Plan = {}): Promise<ReturnType<typeof setup>> {
	const made = setup(plan)
	await made.editor.load()
	return made
}

function retitle(editor: { readonly value: Draft | null }, title: string): void {
	if (editor.value === null) throw new Error('nothing is being edited')
	editor.value.title = title
}

async function saving(editor: { save(): Promise<Outcome | undefined> }): Promise<ReturnType<typeof editor.save>> {
	const outcome = editor.save()
	await settle()
	return outcome
}

describe('the engine behind a form', () => {
	test('a read that a newer one overtook lands nowhere', async () => {
		let land: (value: Row) => void = () => {}
		let reads = 0
		const { editor } = setup({
			load: () =>
				new Promise<Row>((resolve) => {
					reads += 1
					if (reads === 1) land = resolve
					else resolve(row('New', 2))
				}),
		})
		// The address moved on while the first read was still on its way, so a second one left after it.
		const slow = editor.load()
		const quick = editor.load()
		await quick
		expect(editor.value?.title).toBe('New')
		land(row('Old'))
		await slow
		expect(editor.value?.title).toBe('New')
		expect(editor.status).toBe('ready')
	})

	test('keeps what was typed while a save was on its way, and says it is still unsaved', async () => {
		const expected: number[] = []
		let land: (answer: Answer) => void = () => {}
		let saves = 0
		const { editor } = setup({
			update: (_value, at) => {
				expected.push(at)
				saves += 1
				if (saves > 2) return Promise.resolve({ value: row(editor.value?.title ?? '', at + 1), changed: true })
				return new Promise<Answer>((resolve) => (land = resolve))
			},
		})
		await editor.load()
		retitle(editor, 'First')
		const saving = editor.save()
		// The teacher did not wait for the daemon.
		retitle(editor, 'First, and more')
		land({ value: row('First', 2), changed: true })
		expect(await saving).toBe('saved')
		expect(editor.value?.title).toBe('First, and more')
		expect(editor.dirty).toBe(true)
		// The next save stands on the row that was just written, so nobody asks about a collision.
		const again = editor.save()
		expect(expected).toEqual([1, 2])
		land({ value: row('First, and more', 3), changed: true })
		expect(await again).toBe('saved')
		expect(editor.value?.title).toBe('First, and more')
		expect(editor.dirty).toBe(false)
	})

	test('and hears nothing of the failure of the one it overtook', async () => {
		let fail: (reason: unknown) => void = () => {}
		let reads = 0
		const { editor } = setup({
			load: () =>
				new Promise<Row>((resolve, reject) => {
					reads += 1
					if (reads === 1) fail = reject
					else resolve(row('New', 2))
				}),
		})
		const slow = editor.load()
		const quick = editor.load()
		await quick
		// The row it went for is gone, a fact about an address nobody stands on any more.
		fail(new ApiFailure(404, 'not_found', 'no row "old"'))
		await slow
		expect(editor.value?.title).toBe('New')
		expect(editor.status).toBe('ready')
		expect(editor.failure).toBeNull()
	})

	test('an existing row loads clean and is saved with the updatedAt it was read with', async () => {
		const { editor, sent } = await loaded()
		expect(editor.status).toBe('ready')
		expect(editor.dirty).toBe(false)
		retitle(editor, 'Bear')
		expect(editor.dirty).toBe(true)
		expect(await editor.save()).toBe('saved')
		expect(sent).toEqual([1])
		expect(editor.value?.title).toBe('Bear')
		expect(editor.dirty).toBe(false)
	})

	test('an unchanged value is not sent', async () => {
		const { editor, sent } = await loaded()
		expect(await editor.save()).toBe('unchanged')
		expect(sent).toEqual([])
	})

	test('a new row is created, touched or not, and updated after that', async () => {
		const created: string[] = []
		const { editor, sent } = await loaded({
			fresh: () => ({ title: '' }),
			create: async (value) => {
				created.push(value.title)
				return row(value.title, 7)
			},
		})
		expect(editor.value).toEqual({ title: '' })
		// Untouched, Create still goes out: an empty row comes back with the daemon's own reasons.
		expect(await editor.save()).toBe('created')
		expect(created).toEqual([''])
		expect(await editor.save()).toBe('unchanged')
		retitle(editor, 'Snowy owl')
		expect(await editor.save()).toBe('saved')
		expect(sent).toEqual([7])
	})

	test('a form that serves both addresses starts a new row from fresh, whatever it could load', async () => {
		let standingOnANewRow = true
		let stored = row('Fox', 3)
		const created: string[] = []
		const { editor } = await loaded({
			isNew: () => standingOnANewRow,
			load: async () => stored,
			fresh: () => ({ title: '' }),
			create: async (value) => {
				created.push(value.title)
				return (stored = row(value.title, 5))
			},
		})
		// Nothing is read while the address names no row; Create is what writes it.
		expect(editor.value).toEqual({ title: '' })
		retitle(editor, 'Owl')
		expect(await editor.save()).toBe('created')
		expect(created).toEqual(['Owl'])
		// Once the address names the row, the next load reads it from the daemon.
		standingOnANewRow = false
		await editor.load()
		expect(editor.value?.title).toBe('Owl')
		expect(editor.dirty).toBe(false)
	})

	test('a second write elsewhere moves the timestamp the next save expects, and keeps what is typed', async () => {
		const seen: number[] = []
		const { editor } = await loaded({
			update: async (value, expected) => {
				seen.push(expected)
				return { value: row(value.title, 8), changed: true }
			},
		})
		retitle(editor, 'Mine')
		editor.touch(row('Fox', 3))
		expect(editor.value?.title).toBe('Mine')
		expect(editor.dirty).toBe(true)
		expect(await editor.save()).toBe('saved')
		expect(seen).toEqual([3])
		expect(editor.dirty).toBe(false)
	})

	test('a refusal keeps the edits and keeps the reasons for the fields', async () => {
		const issues = [{ path: ['title'], message: 'a title is required' }]
		const { editor } = await loaded({
			update: async () => {
				throw new ApiFailure(400, 'invalid_input', 'nope', { issues })
			},
		})
		retitle(editor, '')
		await expect(editor.save()).rejects.toBeInstanceOf(ApiFailure)
		expect(editor.issues).toEqual(issues)
		expect(editor.submitted).toBe(true)
		expect(editor.dirty).toBe(true)
		expect(editor.busy).toBeNull()
		editor.reset()
		expect(editor.value?.title).toBe('Fox')
		expect(editor.dirty).toBe(false)
	})

	test('counts each refusal that lands with reasons, and nothing else moves the count', async () => {
		const issues = [{ path: ['title'], message: 'a title is required' }]
		let answer: 'reasons' | 'silent' | 'stored' = 'reasons'
		const { editor } = await loaded({
			update: async () => {
				if (answer === 'reasons') throw new ApiFailure(400, 'invalid_input', 'nope', { issues })
				if (answer === 'silent') throw new ApiFailure(500, 'internal', 'the daemon broke')
				return { value: row('Fox', 2), changed: true }
			},
		})
		expect(editor.refusals).toBe(0)
		retitle(editor, '')
		await expect(editor.save()).rejects.toBeInstanceOf(ApiFailure)
		expect(editor.refusals).toBe(1)
		// The same refusal again is another landing: the fields are asked to speak, and the focus comes again.
		await expect(editor.save()).rejects.toBeInstanceOf(ApiFailure)
		expect(editor.refusals).toBe(2)
		editor.reset()
		expect(editor.refusals).toBe(2)
		// A failure without reasons names no field, so it is no refusal to a field.
		answer = 'silent'
		retitle(editor, '')
		await expect(editor.save()).rejects.toBeInstanceOf(ApiFailure)
		expect(editor.refusals).toBe(2)
		// A stored save takes the reasons away and leaves the count where it is.
		answer = 'stored'
		expect(await editor.save()).toBe('saved')
		expect(editor.issues).toEqual([])
		expect(editor.submitted).toBe(false)
		expect(editor.refusals).toBe(2)
	})

	test('a collided save reloads when the reader drops their edits', async () => {
		const { editor, dialogs } = await loaded({
			load: async () => row('Theirs', 5),
			update: async () => {
				throw new ApiFailure(409, 'stale', 'changed', { updatedAt: 5 })
			},
		})
		retitle(editor, 'Mine')
		const outcome = editor.save()
		await settle()
		expect(dialogs.shown?.title).toBe('dialog.conflict.title')
		expect(dialogs.shown?.closedby).toBe('none')
		dialogs.choose(0)
		expect(await outcome).toBe('reloaded')
		expect(editor.value?.title).toBe('Theirs')
		expect(editor.dirty).toBe(false)
	})

	test('a collided save wins when the reader saves over it', async () => {
		let stored = row('Fox', 1)
		const seen: number[] = []
		const { editor, dialogs } = await loaded({
			load: async () => stored,
			update: async (value, expected) => {
				seen.push(expected)
				if (expected === 1) throw new ApiFailure(409, 'stale', 'changed', { updatedAt: 5 })
				stored = row(value.title, 6)
				return { value: stored, changed: true }
			},
		})
		retitle(editor, 'Mine')
		const outcome = editor.save()
		await settle()
		dialogs.choose(1)
		expect(await outcome).toBe('saved')
		expect(seen).toEqual([1, 5])
		expect(editor.value?.title).toBe('Mine')
	})

	test('closing the conflict dialog leaves the edits where they were', async () => {
		const { editor, dialogs } = await loaded({
			update: async () => {
				throw new ApiFailure(409, 'stale', 'changed', { updatedAt: 5 })
			},
		})
		retitle(editor, 'Mine')
		const outcome = editor.save()
		await settle()
		dialogs.dismiss()
		expect(await outcome).toBe('cancelled')
		expect(editor.value?.title).toBe('Mine')
		expect(editor.dirty).toBe(true)
	})

	test('a row that is gone is missing; one that could not be read is failed', async () => {
		const gone = await loaded({
			load: async () => {
				throw new ApiFailure(404, 'not_found', 'no chapter "a"')
			},
		})
		expect(gone.editor.status).toBe('missing')
		const down = await loaded({
			load: async () => {
				throw new ApiFailure(0, 'offline', 'the daemon did not answer')
			},
		})
		expect(down.editor.status).toBe('failed')
		expect(down.editor.failure?.code).toBe('offline')
	})

	test('remove drops the stored row; a blocked delete keeps it and is told to the voice', async () => {
		let removed = false
		const { editor } = await loaded({ remove: async () => void (removed = true) })
		retitle(editor, 'Bear')
		expect(await editor.remove()).toBe(true)
		expect(removed).toBe(true)
		expect(editor.dirty).toBe(false)
		const heard: unknown[] = []
		const voice: Voice = {
			t: (key) => key,
			dialogs: createConfirm(),
			toaster: { push: () => 1 } as unknown as Toaster,
			locale: () => 'en',
			refused: (error) => void heard.push(error),
		}
		const blocked = await loaded({
			remove: async () => {
				throw new ApiFailure(409, 'in_use', 'full', { why: 'p1' })
			},
			voice,
		})
		expect(await blocked.editor.remove()).toBe(false)
		expect(heard).toEqual([new ApiFailure(409, 'in_use', 'full', { why: 'p1' })])
		expect(blocked.editor.refusals).toBe(0)
	})
})

describe('a form that was left', () => {
	test('hears nothing more of the save it had on its way', async () => {
		let land!: (answer: Answer) => void
		let told = 0
		const { editor } = await loaded({
			update: () =>
				new Promise<Answer>((resolve) => {
					land = resolve
				}),
			onStored: () => (told += 1),
		})
		retitle(editor, 'Owl')
		const saving = editor.save()
		await settle()
		expect(editor.busy).toBe('save')
		editor.close()
		land({ value: row('Owl', 2), changed: true })
		expect(await saving).toBeUndefined()
		expect(told).toBe(0)
		expect(editor.busy).toBeNull()
		// What was typed was not swapped for what landed, on a form nobody sees any more.
		expect(editor.value?.title).toBe('Owl')
		expect(editor.dirty).toBe(true)
	})

	test('asks no question about a collision that lands after it', async () => {
		let land!: (error: ApiFailure) => void
		const { editor, dialogs } = await loaded({
			update: () =>
				new Promise<Answer>((_, reject) => {
					land = reject
				}),
		})
		retitle(editor, 'Owl')
		const saving = editor.save()
		await settle()
		editor.close()
		land(new ApiFailure(409, 'stale', 'changed', { updatedAt: 5 }))
		expect(await saving).toBeUndefined()
		expect(dialogs.shown).toBeNull()
	})

	test('is told nothing of the delete it had on its way', async () => {
		let land!: () => void
		let told = 0
		const { editor } = await loaded({
			remove: () =>
				new Promise<void>((resolve) => {
					land = resolve
				}),
			onRemoved: () => (told += 1),
		})
		const removing = editor.remove()
		await settle()
		editor.close()
		land()
		expect(await removing).toBe(false)
		expect(told).toBe(0)
	})

	test('reads nothing more either', async () => {
		let reads = 0
		const { editor } = setup({
			load: async () => {
				reads += 1
				return row('Fox')
			},
		})
		editor.close()
		await editor.load()
		expect(reads).toBe(0)
		expect(editor.value).toBeNull()
	})
})

describe('the catch-up of an address after a create', () => {
	test('says once that the address is only catching up, and only for the row that was made', () => {
		const catchUp = createCatchUp()
		expect(catchUp.catches('new')).toBe(false)
		catchUp.created('fox')
		// Another address came first: the form reads its row like any other.
		expect(catchUp.catches('bear')).toBe(false)
		expect(catchUp.catches('fox')).toBe(false)
		catchUp.created('owl')
		expect(catchUp.catches('owl')).toBe(true)
		expect(catchUp.catches('owl')).toBe(false)
	})
})
