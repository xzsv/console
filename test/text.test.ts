import { describe, expect, test } from 'bun:test'
import { createText, createTheme, translate } from '../src/text.svelte.ts'

/** The keys this test's app keeps its choices under. */
const KEY = 'console.test:locale'
const THEME = 'console.test:theme'
const books = { en: { roster: 'Roster', only: 'Only here' }, id: { roster: 'Daftar nama' } }

/** A storage that refuses everything, for as long as the given function runs. */
async function withoutStorage(run: () => Promise<void>): Promise<void> {
	const saved = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
	Object.defineProperty(globalThis, 'localStorage', {
		configurable: true,
		value: {
			getItem: (): never => {
				throw new Error('SecurityError')
			},
			setItem: (): never => {
				throw new Error('QuotaExceededError')
			},
			removeItem: (): void => {},
		},
	})
	try {
		await run()
	} finally {
		if (saved === undefined) delete (globalThis as { localStorage?: unknown }).localStorage
		else Object.defineProperty(globalThis, 'localStorage', saved)
	}
}

describe('translate', () => {
	test('fills the slots', () => {
		expect(translate({ saved: 'Saved “{name}” ({count})' }, 'saved', { name: 'Fox', count: 2 })).toBe('Saved “Fox” (2)')
	})

	test('keeps a slot that has no value, so the gap is seen', () => {
		expect(translate({ saved: 'Saved “{name}”' }, 'saved', {})).toBe('Saved “{name}”')
	})

	test('shows the key itself when the word is missing', () => {
		expect(translate({}, 'gate.title')).toBe('gate.title')
	})
})

describe('createText', () => {
	test('speaks the languages it was given, and answers in any on request', () => {
		localStorage.removeItem(KEY)
		const text = createText(books, { localeKey: KEY, fallback: 'en' })
		text.set('id')
		expect(text.locale).toBe('id')
		expect(text.t('roster')).toBe('Daftar nama')
		expect(text.in('en', 'roster')).toBe('Roster')
		expect(text.in('xx', 'roster')).toBe('Roster')
		expect(text.t('nowhere')).toBe('nowhere')
	})

	test('falls back to the fallback language for a word only it has', () => {
		const text = createText(books, { localeKey: KEY, fallback: 'en' })
		text.set('id')
		expect(text.t('only')).toBe('Only here')
	})

	test('keeps the chosen language under the key the app gave, and tells the document', () => {
		const text = createText(books, { localeKey: KEY, fallback: 'en' })
		text.set('id')
		expect(localStorage.getItem(KEY)).toBe('id')
		expect(document.documentElement.lang).toBe('id')
	})

	test('reads the language of an earlier visit, else the first one the browser asks for', () => {
		localStorage.setItem(KEY, 'id')
		expect(createText(books, { localeKey: KEY, fallback: 'en' }).locale).toBe('id')
		localStorage.setItem(KEY, 'xx')
		expect(createText(books, { localeKey: KEY, fallback: 'en' }).locale).toBe('en')
		const asked = Object.getOwnPropertyDescriptor(Navigator.prototype, 'languages')
		Object.defineProperty(navigator, 'languages', { configurable: true, value: ['fr-FR', 'id-ID', 'en-US'] })
		try {
			localStorage.removeItem(KEY)
			expect(createText(books, { localeKey: KEY, fallback: 'en' }).locale).toBe('id')
		} finally {
			// The question of this browser is its prototype's; the answer lent above is taken back.
			delete (navigator as { languages?: unknown }).languages
			if (asked !== undefined) Object.defineProperty(Navigator.prototype, 'languages', asked)
		}
	})

	test('keeps a choice for this visit alone when the browser refuses storage', async () => {
		await withoutStorage(async () => {
			const text = createText(books, { localeKey: KEY, fallback: 'en' })
			expect(text.locale).toBe('en')
			text.set('id')
			expect(text.locale).toBe('id')
		})
	})
})

describe('createTheme', () => {
	test('is dark until the reader chose light, keeps the choice, and tells the document', () => {
		localStorage.removeItem(THEME)
		const theme = createTheme({ key: THEME })
		expect(theme.value).toBe('dark')
		expect(document.documentElement.dataset.theme).toBe('dark')
		theme.set('light')
		expect(localStorage.getItem(THEME)).toBe('light')
		expect(document.documentElement.dataset.theme).toBe('light')
		expect(createTheme({ key: THEME }).value).toBe('light')
	})

	test('keeps a choice for this visit alone when the browser refuses storage', async () => {
		await withoutStorage(async () => {
			const theme = createTheme({ key: THEME })
			expect(theme.value).toBe('dark')
			theme.set('light')
			expect(theme.value).toBe('light')
			expect(document.documentElement.dataset.theme).toBe('light')
		})
	})
})
