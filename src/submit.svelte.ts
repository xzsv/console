// How fields learn that a save was refused: the form publishes it once, every field reads it.

import { getContext, setContext } from 'svelte'

const KEY = Symbol('console.submitted')

export function publishSubmitted(isSubmitted: () => boolean): void {
	setContext(KEY, isSubmitted)
}

/** False inside a form that publishes nothing, such as a filter. */
export function submitted(): boolean {
	return getContext<(() => boolean) | undefined>(KEY)?.() ?? false
}
