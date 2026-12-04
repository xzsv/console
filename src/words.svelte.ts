// The few words the kit shows that are not the app's own data: the app's text table holds them
// in every language it speaks, the kit holds none.

import { getContext, setContext } from 'svelte'

/** Read when a word is shown, so it follows the app's language as that changes. */
export type Words = {
	optional(): string
	none(): string
	loading(): string
}

const KEY = Symbol('console.words')

export function provideWords(words: Words): void {
	setContext(KEY, words)
}

/** The words given above. A page that shows one of them without a provider is wired wrong, so this throws. */
export function useWords(): Words {
	const words = getContext<Words | undefined>(KEY)
	if (words === undefined) {
		throw new Error('console words are missing: provideWords() them above this page')
	}
	return words
}
