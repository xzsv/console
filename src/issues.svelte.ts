// The reasons one save was refused, shared with every field of a form through context, so a
// form hands them out once instead of threading the same list through each of its fields.

import { getContext, setContext } from 'svelte'

/** One reason a save was refused: the field it names, by the path the daemon gives it, and the words of the reason. */
export type Issue = {
	readonly path: readonly (string | number)[]
	readonly message: string
}

const KEY = Symbol('console.issues')

export function provideIssues(read: () => readonly Issue[]): void {
	setContext(KEY, read)
}

/** What went wrong with the field that asks, among everything that went wrong with the form. */
export function fieldIssues(): readonly Issue[] {
	const read = getContext<(() => readonly Issue[]) | undefined>(KEY)
	return read?.() ?? []
}
