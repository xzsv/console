// One `t()` for the whole console. The dictionaries are passed in, so the kit carries no words of
// its own: a word the chosen language lacks is read from the fallback language, and the choice is
// kept under the key the app names. Choosing a language out of what a browser offers is the
// suite's (`pickLocale` of `@xzsv/i18n`).

import { pickLocale } from '@xzsv/i18n/locale'

export type Dictionary = Readonly<Record<string, string>>
export type Vars = Readonly<Record<string, string | number>>

/** Fills `{name}` slots. A slot without a value stays visible, so a missing variable is seen. */
export function translate(dictionary: Dictionary, key: string, vars: Vars = {}): string {
	const template: string | undefined = dictionary[key]
	if (template === undefined) return key
	return template.replace(/\{(\w+)\}/g, (slot: string, name: string): string => {
		const value: string | number | undefined = vars[name]
		return value === undefined ? slot : String(value)
	})
}

/** The language of an earlier visit, else the first one the browser asks for that is spoken here. */
function readLocale<L extends string>(key: string, spoken: readonly L[], fallback: L): L {
	try {
		const saved = localStorage.getItem(key)
		if (saved !== null) return pickLocale([saved], spoken, fallback)
	} catch {
		// Storage can be unavailable (private mode): fall through to the browser languages.
	}
	return pickLocale(typeof navigator === 'undefined' ? [] : navigator.languages, spoken, fallback)
}

export type Text<L extends string = string> = {
	readonly locale: L
	readonly t: (key: string, vars?: Vars) => string
	set(locale: L): void
	/** The same lookup in one named language. It reads no state. */
	in(locale: string, key: string, vars?: Vars): string
}

export type TextOptions<L extends string> = {
	/** The localStorage key the chosen language is kept under. */
	readonly localeKey: string
	/** The language a word is read from when the chosen one lacks it. */
	readonly fallback: NoInfer<L>
}

/** `L` is the languages the dictionaries speak; every word is looked up in the one chosen. */
export function createText<L extends string>(
	dictionaries: Readonly<Record<L, Dictionary>>,
	options: TextOptions<L>,
): Text<L> {
	const spoken = Object.keys(dictionaries) as L[]
	const home: Dictionary = dictionaries[options.fallback] ?? {}
	const state = $state({ locale: readLocale(options.localeKey, spoken, options.fallback) })
	/** The book of one language; a word it lacks is read from the fallback's. */
	const book = (locale: string, key: string): Dictionary => {
		const own: Dictionary | undefined = spoken.includes(locale as L) ? dictionaries[locale as L] : undefined
		return own !== undefined && own[key] !== undefined ? own : home
	}
	return {
		get locale(): L {
			return state.locale
		},
		t: (key, vars) => translate(book(state.locale, key), key, vars),
		in: (locale, key, vars) => translate(book(locale, key), key, vars),
		set(locale) {
			if (!spoken.includes(locale)) return
			state.locale = locale
			try {
				localStorage.setItem(options.localeKey, locale)
			} catch {
				// Without storage the choice lasts for this visit only.
			}
			if (typeof document !== 'undefined') document.documentElement.lang = locale
		},
	}
}

export type Theme = 'dark' | 'light'
export type ThemeSwitch = ReturnType<typeof createTheme>

export function createTheme(options: { readonly key: string }) {
	const theme = $state({ value: readTheme(options.key) })
	const apply = (value: Theme): void => {
		if (typeof document === 'undefined') return
		document.documentElement.dataset.theme = value
	}
	apply(theme.value)
	return {
		get value(): Theme {
			return theme.value
		},
		set(next: Theme) {
			theme.value = next
			try {
				localStorage.setItem(options.key, next)
			} catch {
				// Without storage the choice lasts for this visit only.
			}
			apply(next)
		},
	}
}

function readTheme(key: string): Theme {
	try {
		return localStorage.getItem(key) === 'light' ? 'light' : 'dark'
	} catch {
		return 'dark'
	}
}
