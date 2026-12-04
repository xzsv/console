// The props of every component, written once: a component takes its type from here, and its
// `.d.ts` hands the same type to an app, which never reads the `.svelte` source.
import type { Confirm } from '@xzsv/dialog'
import type { Toaster } from '@xzsv/notify'
import type { Snippet } from 'svelte'
import type { HTMLButtonAttributes } from 'svelte/elements'
import type { Choice } from './choice.ts'
import type { Issue } from './issues.svelte.ts'

/** What a field hands the control under it. */
export type Hand = {
	readonly invalid: boolean
	/** The `aria-describedby` of the control: its hint, then its reasons while they show. */
	readonly describedBy: string | undefined
	/** Says the control was left, which is when a field may first say what is wrong with it. */
	touch(): void
}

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
	/** Left out, the form's shared list is read (see `provideIssues`). */
	issues?: readonly Issue[] | undefined
	hint?: string | undefined
	optional?: boolean | undefined
	children: Snippet<[Hand]>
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
