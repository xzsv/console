// The props of every component, written once: a component takes its type from here, and its
// `.d.ts` hands the same type to an app, which never reads the `.svelte` source.
import type { Confirm } from '@xzsv/dialog'
import type { FieldState, Issue } from '@xzsv/field'
import type { Toaster } from '@xzsv/notify'
import type { Snippet } from 'svelte'
import type { HTMLButtonAttributes } from 'svelte/elements'
import type { Choice } from './choice.ts'

export type ButtonProps = {
	variant?: 'primary' | 'quiet' | 'danger' | undefined
	size?: 'sm' | 'md' | undefined
	children: Snippet
} & Omit<HTMLButtonAttributes, 'variant' | 'size'>

export type FieldProps = {
	id: string
	label: string
	/** The path the daemon names this field by, such as `['texts', 'en', 'title']`. */
	name: readonly (string | number)[]
	/**
	 * This field's reasons. Left out, they are read from the form (`provideForm`): a reason is the
	 * field's when its path is the field's whole `name`.
	 */
	issues?: readonly Issue[] | undefined
	hint?: string | undefined
	optional?: boolean | undefined
	/** The control. It gets the field: `fieldControl(field)` keeps the control in step with it. */
	children: Snippet<[FieldState]>
}

export type TextFieldProps = {
	id: string
	label: string
	name: readonly (string | number)[]
	/** A line of an array is read as `string | undefined`; an undefined value shows as empty. */
	value?: string | undefined
	issues?: readonly Issue[] | undefined
	hint?: string | undefined
	optional?: boolean | undefined
	placeholder?: string | undefined
	multiline?: boolean | undefined
	mono?: boolean | undefined
	lang?: string | undefined
	maxLength?: number | undefined
	spellcheck?: boolean | undefined
}

export type NumberFieldProps = {
	id: string
	label: string
	name: readonly (string | number)[]
	value?: number | undefined
	issues?: readonly Issue[] | undefined
	hint?: string | undefined
}

export type SelectFieldProps<T extends string | number | null> = {
	id: string
	label: string
	name: readonly (string | number)[]
	choices: readonly Choice<T>[]
	value?: T | undefined
	/** Adds a "None" choice that selects this value, first in the list. */
	none?: T | undefined
	issues?: readonly Issue[] | undefined
	hint?: string | undefined
	optional?: boolean | undefined
}

export type FilterOption = { readonly key: string; readonly label: string; readonly count: number }

export type FilterProps = {
	label: string
	options: readonly FilterOption[]
	value: string
}

export type NoticeProps = {
	title: string
	body?: string | undefined
	/** `danger` is a failure that arrived while the reader was looking, so it is announced. */
	tone?: 'empty' | 'danger' | undefined
	children?: Snippet | undefined
}

export type SkeletonProps = {
	rows?: number | undefined
	shape?: 'rows' | 'form' | 'table' | undefined
}

export type DialogsProps = {
	dialogs: Confirm
	/** Held while a question waits: a toast must not cover it. */
	toaster: Toaster
}

/** The gate takes nothing: the session, the words, the lane and the program are the parts given above it. */
export type GateProps = Record<string, never>

/** The page for an address the console does not have takes nothing. */
export type NotFoundProps = Record<string, never>

export type ShellProps = {
	/** The page, rendered in the shell's `<main>` once the gate is open. */
	children: Snippet
}
