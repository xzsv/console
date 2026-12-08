// The engine behind every form. It holds the value being edited against the value last read
// from the daemon, knows when they differ, saves with the daemon's own `updatedAt`, and walks a
// collided save through its dialog. A form owns its fields; this owns the consequences. Every
// word it says is the app's: the voice carries them, the keys of the questions and the reason of a
// refused removal.

import type { Confirm } from '@xzsv/dialog'
import type { Issue } from '@xzsv/field'
import type { Toaster } from '@xzsv/notify'
import { ApiFailure } from './api.ts'
import { holdLeaving, type Leaving } from './leaving.svelte.ts'
import { askConflict } from './questions.ts'
import type { Vars } from './text.svelte.ts'
import { dateTime } from './time.ts'

export type Voice = {
	readonly t: (key: string, vars?: Vars) => string
	readonly dialogs: Confirm
	readonly toaster: Toaster
	/** The language the reader chose, as `en` or `id`. */
	readonly locale: () => string
	/** Says why a write the daemon refused did not go through; the words are the app's. */
	readonly refused: (error: unknown) => void
}

export type Outcome = 'created' | 'saved' | 'unchanged' | 'reloaded' | 'cancelled'

/** Every row as the admin API returns it carries the moment it last changed, or null while it has none: a translation that is not there yet. */
export type Row = { readonly updatedAt: number | null }

export type EditorHooks<T, V extends Row> = {
	readonly load?: () => Promise<V>
	/**
	 * Says the form stands on a new row, one that has no id yet: it starts from `fresh` and is written
	 * through `create`, whatever `load` would do. A form that serves both addresses needs this, because
	 * the router keeps its instance when the address changes.
	 */
	readonly isNew?: () => boolean
	/** A new row starts from this value and is written through `create`. */
	readonly fresh?: () => T
	readonly create?: (value: T) => Promise<V>
	/** `expectedUpdatedAt` is what the last read saw, `null` included where a row may have no moment yet: a row that changed since is the daemon's to refuse. */
	readonly update: (
		value: T,
		expectedUpdatedAt: V['updatedAt'],
	) => Promise<{ readonly value: V; readonly changed: boolean }>
	readonly remove?: (value: T) => Promise<void>
	readonly draft: (stored: V) => T
	/** The name used when talking about this row: the title, or the id while it has none. */
	readonly title: (value: T) => string
	readonly onStored?: (stored: V, outcome: 'created' | 'saved') => void
	readonly onRemoved?: () => void
}

export type Editor<T> = {
	readonly status: 'loading' | 'ready' | 'missing' | 'failed'
	readonly value: T | null
	readonly failure: ApiFailure | null
	readonly dirty: boolean
	readonly busy: 'save' | 'delete' | null
	/** True after a save the daemon refused: fields may then show what was wrong. */
	readonly submitted: boolean
	/** The daemon's reasons from its last refusal, each naming its field. */
	readonly issues: readonly Issue[]
	/** How many saves were refused with reasons. It moves as a refusal lands, and at no other time. */
	readonly refusals: number
	/** True once `close()` was called: the form is gone, and what is still on its way will be dropped. */
	readonly closed: boolean
	load(): Promise<void>
	save(): Promise<Outcome | undefined>
	/** Removes the stored row. The caller asks first; the refusal is told to the voice. */
	remove(): Promise<boolean>
	/** Puts the saved value back into the form. */
	reset(): void
	/**
	 * The row changed on the daemon outside a save here (a second write). Its timestamp becomes the
	 * one the next save expects; what is typed stays.
	 */
	touch(row: Row): void
	/**
	 * Says the form was left. Whatever it still had on its way is dropped when it lands: no word to
	 * the teacher, no question, no step to another address from a page that is gone.
	 */
	close(): void
}

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

export function createEditor<T, V extends Row>(hooks: EditorHooks<T, V>, voice: Voice): Editor<T> {
	let status = $state<Editor<T>['status']>('loading')
	let value = $state<T | null>(null)
	let failure = $state<ApiFailure | null>(null)
	let busy = $state<Editor<T>['busy']>(null)
	let submitted = $state(false)
	let issues = $state<Issue[]>([])
	let refusals = $state(0)
	let baseline: T | null = null
	let expected: Row['updatedAt'] | undefined
	let gone = false
	/** Counts the reads of the row, so one that a newer one overtook lands nowhere. */
	let visit = 0

	const dirty = (): boolean => value !== null && baseline !== null && JSON.stringify(value) !== JSON.stringify(baseline)

	/**
	 * `keep` is for a teacher who went on typing while their save was on its way: their words are newer than
	 * what came back, so the draft stays and only the line of what is stored moves.
	 */
	function accept(stored: V, keep = false): void {
		const landed = hooks.draft(stored)
		if (!keep || value === null) value = landed
		baseline = copy(landed)
		expected = stored.updatedAt
		issues = []
		submitted = false
	}

	async function load(): Promise<void> {
		if (gone) return
		const mine = ++visit
		failure = null
		if (hooks.load === undefined || hooks.isNew?.() === true) {
			value = hooks.fresh?.() ?? null
			baseline = copy(value)
			expected = undefined
			issues = []
			submitted = false
			status = 'ready'
			return
		}
		status = 'loading'
		try {
			const row = await hooks.load()
			if (gone || mine !== visit) return
			accept(row)
			status = 'ready'
		} catch (error) {
			// And fails nowhere: what it says is about a row the form has left.
			if (gone || mine !== visit) return
			if (!(error instanceof ApiFailure)) throw error
			failure = error
			status = error.code === 'not_found' ? 'missing' : 'failed'
		}
	}

	async function save(): Promise<Outcome | undefined> {
		if (busy !== null || value === null) return undefined
		// A new row starts clean and is still worth creating: Create is the only way forward.
		if (!dirty() && expected !== undefined) return 'unchanged'
		busy = 'save'
		submitted = true
		issues = []
		// What leaves for the daemon. The draft is compared with it when the answer comes.
		const sent = JSON.stringify(value)
		try {
			if (expected === undefined) {
				if (hooks.create === undefined) throw new Error('this editor cannot create a row')
				const stored = await hooks.create(value)
				if (gone) return undefined
				// Taken as it came back, whatever was typed since: a new row is the daemon's now, in shape and
				// in place, and the draft of the form that made it does not stand over it.
				accept(stored)
				hooks.onStored?.(stored, 'created')
				return 'created'
			}
			const answer = await hooks.update(value, expected)
			if (gone) return undefined
			accept(answer.value, JSON.stringify(value) !== sent)
			hooks.onStored?.(answer.value, 'saved')
			return answer.changed ? 'saved' : 'unchanged'
		} catch (error) {
			if (gone) return undefined
			if (error instanceof ApiFailure && error.code === 'stale' && hooks.load !== undefined && value !== null) {
				const at = error.details.updatedAt
				const choice = await askConflict(
					voice,
					hooks.title(value),
					typeof at === 'number' ? dateTime(at, voice.locale()) : '',
				)
				busy = null
				if (gone) return undefined
				if (choice === 'reload') {
					await load()
					return 'reloaded'
				}
				// `null` is "nothing is stored": the save over it is the one that recreates the row.
				if (choice === 'over' && (typeof at === 'number' || at === null)) {
					expected = at
					return save()
				}
				return 'cancelled'
			}
			if (error instanceof ApiFailure) {
				issues = [...error.issues]
				if (issues.length > 0) refusals++
			}
			throw error
		} finally {
			busy = null
		}
	}

	return {
		get status() {
			return status
		},
		get value() {
			return value
		},
		get failure() {
			return failure
		},
		get dirty() {
			return dirty()
		},
		get busy() {
			return busy
		},
		get submitted() {
			return submitted
		},
		get issues() {
			return issues
		},
		get refusals() {
			return refusals
		},
		get closed() {
			return gone
		},
		load,
		save,
		async remove() {
			if (busy !== null || value === null || hooks.remove === undefined) return false
			busy = 'delete'
			try {
				await hooks.remove(value)
				if (gone) return false
				baseline = copy(value)
				hooks.onRemoved?.()
				return true
			} catch (error) {
				voice.refused(error)
				return false
			} finally {
				busy = null
			}
		},
		close() {
			gone = true
		},
		reset() {
			if (baseline === null) return
			value = copy(baseline)
			issues = []
			submitted = false
		},
		touch(row) {
			expected = row.updatedAt
			baseline = copy(hooks.draft(row as V))
		},
	}
}

/**
 * While the editor holds unsaved edits, it becomes the form the router asks before the selection
 * changes, and the page itself refuses to be closed. Call it from an effect; its cleanup lets go.
 */
export function holdWhileDirty(
	editor: { readonly dirty: boolean },
	token: object,
	form: Omit<Leaving, 'dirty'>,
): (() => void) | undefined {
	if (!editor.dirty) return undefined
	const guard = (event: BeforeUnloadEvent): void => event.preventDefault()
	window.addEventListener('beforeunload', guard)
	holdLeaving(token, { ...form, dirty: true })
	return () => {
		window.removeEventListener('beforeunload', guard)
		holdLeaving(token, null)
	}
}

/**
 * For a form that serves `/new/<kind>` and `/<kind>/:id` from one instance. Once it has created a row it moves on
 * to that row's address, and the effect that reads the row of an address would read the row back while the form
 * holds it already: a flash of its skeleton, and whatever was typed in that moment lost. `catches` says, once,
 * that an address is only catching up with what the form made.
 */
export function createCatchUp(): { created(id: string): void; catches(id: string | undefined): boolean } {
	let pending: string | undefined
	return {
		created(id) {
			pending = id
		},
		catches(id) {
			const mine = pending
			pending = undefined
			return mine !== undefined && mine === id
		},
	}
}
