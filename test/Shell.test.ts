import { createConfirm } from '@xzsv/dialog'
import { createToasts } from '@xzsv/notify'
import { createVersions } from '@xzsv/versions'
import { afterEach, describe, expect, test } from 'bun:test'
import { flushSync, mount } from 'svelte'
import type { ConsoleSpec, DaemonMeta, Engine } from '../src/parts.svelte.ts'
import { createSession } from '../src/session.svelte.ts'
import { createText, createTheme } from '../src/text.svelte.ts'
import { dateTime } from '../src/time.ts'
import { createUi } from '../src/ui.svelte.ts'
import NoParts from './NoParts.svelte'
import ShellHarness from './ShellHarness.svelte'
import { element, elements, type Mounted, mountHarness } from './harness.svelte.ts'

// The chrome of a console on an element tree (happy-dom): the gate in each of its states, the bar
// and the page around it, the lost page, and the one rule for where you are. The parts are made
// here as an app makes them, with the kit's own engine and a small console of three sections; the
// daemon is a `fetch` that answers what each test needs.

const KEY = 'console:test:token'
const meta: DaemonMeta = {
	lane: 'preview',
	version: '0.0.0',
	build: { id: 'abc1234', builtAt: '2026-01-02T03:04:05.000Z' },
}

// Every word the chrome speaks, in two languages.
const en = {
	'shell.skip': 'Skip to the content',
	'shell.main': 'Main navigation',
	'shell.tree': 'Open the list',
	'shell.closeTree': 'Close the list',
	'shell.language': 'Language',
	'shell.signout': 'Sign out',
	'shell.dark': 'Dark',
	'shell.light': 'Light',
	'shell.about': 'Lane, version and build',
	'shell.built': 'Student build {when}',
	'shell.stale': 'A new version is available.',
	'shell.reload': 'Reload',
	'toast.region': 'Notifications',
	'toast.close': 'Close',
	'toast.actions': 'actions available',
	'toast.live': 'Live',
	'gate.title': 'Test console',
	'gate.token': 'Token',
	'gate.show': 'Show the token',
	'gate.hide': 'Hide the token',
	'gate.enter': 'Come in',
	'gate.hint': 'The token stays in this browser.',
	'gate.checking': 'Asking the daemon',
	'gate.offline': 'The daemon did not answer.',
	'gate.disabled': 'The admin API is off on this lane because no token exists yet. On the server, run',
	'gate.then': 'then paste the token it prints.',
	'gate.refused': 'This token was refused.',
	'notFound.title': 'No such page',
	'notFound.body': 'Nothing lives at {path}.',
	'notFound.back': 'Back to the roster',
	'common.retry': 'Retry',
	'nav.roster': 'Roster',
	'nav.bank': 'Question bank',
	'nav.runs': 'Runs',
}
const id = {
	...en,
	'shell.main': 'Navigasi utama',
	'shell.signout': 'Keluar',
	'gate.title': 'Konsol uji',
	'nav.roster': 'Roster',
	'nav.bank': 'Bank soal',
	'nav.runs': 'Sesi',
}

const SECTIONS = [
	{ key: 'nav.roster', to: '/roster' },
	{ key: 'nav.bank', to: '/bank' },
	{ key: 'nav.runs', to: '/runs' },
] as const

type Answer =
	| 'open' // /meta answers the meta above
	| 'refused' // 401
	| 'disabled' // 503 admin_disabled
	| 'offline' // no answer at all

type Setup = {
	answer?: Answer | undefined
	/** A stored token: the session checks it when it is made. */
	token?: string | undefined
	/** The daemon serves a build other than the page's. */
	stale?: boolean | undefined
	start?: string | undefined
	page?: 'home' | 'lost' | 'tree' | undefined
	/** What the app says of where its console lives and which languages it offers. */
	base?: string | undefined
	languages?: ('en' | 'id')[] | undefined
}

let mounted: Mounted[] = []
let fetchBefore = globalThis.fetch

afterEach(() => {
	for (const one of mounted.splice(0)) one.takeDown()
	globalThis.fetch = fetchBefore
	localStorage.clear()
})

function answering(options: { answer: Answer; stale: boolean }): typeof fetch {
	const offline = options.answer === 'offline'
	return (async (input: unknown) => {
		const url = String(input)
		if (offline) throw new TypeError('the daemon did not answer')
		if (url.endsWith('/meta')) {
			if (options.answer === 'refused') {
				return new Response(JSON.stringify({ ok: false, error: { code: 'unauthorized', message: 'no' } }), {
					status: 401,
				})
			}
			if (options.answer === 'disabled') {
				return new Response(
					JSON.stringify({ ok: false, error: { code: 'admin_disabled', message: 'off' } }),
					{ status: 503 },
				)
			}
			return new Response(JSON.stringify({ ok: true, ...meta }), { status: 200 })
		}
		if (url.endsWith('/versions')) {
			const build = {
				id: options.stale ? 'deadbee' : meta.build!.id,
				lane: 'preview',
				builtAt: meta.build!.builtAt,
				version: meta.version,
				tag: null,
			}
			return new Response(JSON.stringify({ build, releases: [] }), { status: 200 })
		}
		return new Response('{}', { status: 200 })
	}) as typeof fetch
}

/** One console, made as an app makes it, with the shell mounted on the given address. */
function setup(options: Setup = {}) {
	const answer = options.answer ?? 'open'
	const stale = options.stale ?? false
	if (options.token !== undefined) localStorage.setItem(KEY, options.token)
	globalThis.fetch = answering({ answer, stale })

	const engine: Engine<DaemonMeta, 'en' | 'id'> = {
		text: createText({ en, id }, { localeKey: 'console:test:locale', fallback: 'en' }),
		session: createSession<DaemonMeta>({ storageKey: KEY, base: '/api/admin' }),
		dialogs: createConfirm(),
		toaster: createToasts(),
		ui: createUi(),
		theme: createTheme({ key: 'console:test:theme' }),
		versions: createVersions({ url: '/api/versions', buildId: meta.build!.id }),
	}
	const spec: ConsoleSpec<'en' | 'id'> = {
		lane: 'dev',
		base: options.base ?? '/admin',
		brand: { name: 'TEST', eyebrow: 'console' },
		program: 'pi27',
		languages: options.languages ?? ['en', 'id'],
		sections: SECTIONS,
	}
	const one = mountHarness(ShellHarness, {
		engine,
		spec,
		start: options.start ?? '/admin/roster',
		page: options.page ?? 'home',
	})
	mounted.push(one)

	const nav = () => elements<HTMLAnchorElement>(one.target, 'nav .items a')
	const marked = () => nav().filter((link) => link.getAttribute('aria-current') === 'page').map((link) => link.textContent)
	const heading = () => element(one.target, 'h1.section').textContent
	/** Lets the session's first question and its answer land. */
	const settled = async (): Promise<void> => {
		await new Promise((done) => setTimeout(done, 0))
		flushSync()
	}
	return { ...one, engine, spec, nav, marked, heading, settled }
}

describe('the gate', () => {
	test('with no token it asks for one, and the empty field keeps the way in closed', async () => {
		const one = setup()
		await one.settled()
		const gate = element(one.target, 'main.gate')
		expect(gate.querySelector('form.card')).not.toBeNull()
		expect(element(gate, 'h1').textContent).toBe('Test console')
		expect(element(gate, '.eyebrow').textContent).toBe('dev')
		expect(one.target.querySelector('.console')).toBeNull()
		const submit = element<HTMLButtonElement>(gate, 'button[type=submit]')
		expect(submit.disabled).toBe(true)
	})

	test('a stored token the daemon accepts opens the gate, and no gate is drawn again', async () => {
		const one = setup({ token: 't0k' })
		expect(one.engine.session.gate).toBe('checking')
		await one.settled()
		expect(one.engine.session.gate).toBe('open')
		expect(one.target.querySelector('main.gate')).toBeNull()
		expect(one.target.querySelector('.console')).not.toBeNull()
	})

	test('while the daemon is asked about a stored token the gate says so, and offers no way in yet', async () => {
		const one = setup({ token: 't0k' })
		expect(element(one.target, 'main.gate [role=status]').textContent).toBe(en['gate.checking'])
		expect(one.target.querySelector('#token')).toBeNull()
		expect(one.target.querySelector('button[type=submit]')).toBeNull()
		await one.settled()
		expect(one.engine.session.gate).toBe('open')
	})

	test('a typed token is entered; one the daemon refuses is said in the field, which is marked, and is kept nowhere', async () => {
		const refused = setup({ answer: 'refused' })
		await refused.settled()
		const input = element<HTMLInputElement>(refused.target, '#token')
		input.value = 'wr0ng'
		input.dispatchEvent(new Event('input', { bubbles: true }))
		flushSync()
		element<HTMLButtonElement>(refused.target, 'button[type=submit]').click()
		await refused.settled()
		expect(refused.engine.session.gate).toBe('refused')
		expect(localStorage.getItem(KEY)).toBeNull()
		// While the daemon is asked the form is not on screen; it comes back with what was typed.
		const again = element<HTMLInputElement>(refused.target, '#token')
		expect(again.value).toBe('wr0ng')
		expect(again.getAttribute('aria-invalid')).toBe('true')
		expect(again.getAttribute('aria-describedby')).toBe('token-error token-note')
		expect(element(refused.target, '#token-error').textContent).toBe('This token was refused.')
	})

	test('a lane with no token says the command that makes one, and still takes a token', async () => {
		const one = setup({ answer: 'disabled', token: 't0k' })
		await one.settled()
		expect(one.engine.session.gate).toBe('disabled')
		expect(element(one.target, '.command').textContent).toBe('pi27 token --lane dev')
		expect([...one.target.querySelectorAll('main.gate .state')].map((line) => line.textContent)).toEqual([
			en['gate.disabled'],
			en['gate.then'],
			en['gate.hint'],
		])
		expect(one.target.querySelector('#token')).not.toBeNull()
	})

	test('a daemon that does not answer is said, with Retry, and no token form', async () => {
		const one = setup({ answer: 'offline', token: 't0k' })
		await one.settled()
		expect(one.engine.session.gate).toBe('offline')
		expect(one.target.querySelector('#token')).toBeNull()
		expect(element(one.target, 'main.gate [role=status]').textContent).toBe('The daemon did not answer.')
		expect(element(one.target, '.reason').textContent).toContain('the daemon did not answer')
		expect([...one.target.querySelectorAll('main.gate button')].map((button) => button.textContent)).toEqual([
			'Retry',
		])
	})

	test('the show button turns the password into text and back', async () => {
		const one = setup()
		await one.settled()
		const show = element<HTMLButtonElement>(one.target, '.row button')
		expect(element<HTMLInputElement>(one.target, '#token').type).toBe('password')
		show.click()
		flushSync()
		expect(element<HTMLInputElement>(one.target, '#token').type).toBe('text')
		expect(show.getAttribute('aria-pressed')).toBe('true')
		expect(show.textContent).toBe('Hide the token')
	})
})

describe('the shell', () => {
	test('the bar names the sections in order, as plain anchors under the base, and marks the one that owns the address', async () => {
		const one = setup({ token: 't0k' })
		await one.settled()
		expect(one.nav().map((link) => link.textContent)).toEqual(['Roster', 'Question bank', 'Runs'])
		expect(one.nav().map((link) => link.getAttribute('href'))).toEqual(['/admin/roster', '/admin/bank', '/admin/runs'])
		expect(one.nav().every((link) => link.hasAttribute('data-preload'))).toBe(true)
		expect(one.marked()).toEqual(['Roster'])
		expect(one.heading()).toBe('Roster')
		const brand = element<HTMLAnchorElement>(one.target, 'nav .brand')
		expect(brand.getAttribute('href')).toBe('/admin/roster')
		expect(brand.querySelector('.name')?.textContent).toBe('TEST')
		expect(brand.querySelector('.eyebrow')?.textContent).toBe('console')
	})

	test('the brand carries the preload mark, empty like the items and the lost page\'s way back', async () => {
		const one = setup({ token: 't0k' })
		await one.settled()
		expect(element<HTMLAnchorElement>(one.target, 'nav .brand').getAttribute('data-preload')).toBe('')
	})

	test('the skip link is the console\'s first link, speaks its word, and leads to the main of the page', async () => {
		const one = setup({ token: 't0k' })
		await one.settled()
		const shell = element(one.target, '.console')
		const skip = element<HTMLAnchorElement>(shell, 'a.skip')
		expect(elements(shell, 'a')[0]!.classList.contains('skip')).toBe(true)
		expect(skip.textContent).toBe(en['shell.skip'])
		expect(skip.getAttribute('href')).toBe('#main')
		expect(document.querySelector('main#main')).not.toBeNull()
	})

	test('a section owns its own address and everything under it', async () => {
		const one = setup({ token: 't0k' })
		await one.settled()
		const brand = () => element(one.target, 'nav .brand').getAttribute('aria-current')
		expect(brand()).toBe('page')
		one.instance.go('/admin/runs/12/results')
		expect(one.marked()).toEqual(['Runs'])
		expect(one.heading()).toBe('Runs')
		expect(brand()).toBeNull()
		one.instance.go('/admin/bank/')
		expect(one.marked()).toEqual(['Question bank'])
		expect(one.heading()).toBe('Question bank')
	})

	// The test plugin used to strip a component's TypeScript with a transpiler before compiling it, and a
	// transpiler drops a bare `void section`: in tests the effect below had nothing to follow, so this
	// test could not pass while a browser scrolled the bar all along. The compiler reads the TypeScript
	// itself now, as a build does.
	test('when the address changes the bar brings the section it now marks into view', async () => {
		// happy-dom draws nothing: a stand-in stands where the browser's scroll would, and is taken
		// back in the end so no other test scrolls by it.
		const bring = Element.prototype.scrollIntoView
		const calls: { item: Element; marked: boolean; options: unknown }[] = []
		Element.prototype.scrollIntoView = function (this: Element, ...args: unknown[]) {
			calls.push({ item: this, marked: this.matches('.item.active'), options: args[0] })
		}
		try {
			const one = setup({ token: 't0k' })
			await one.settled()
			// The gate holds the bar back until the daemon has answered, so the first scroll a test can
			// see is the first change of section after it. The drain after each go gives the engine its
			// turn to speak, as the rest of this file does.
			one.instance.go('/admin/bank')
			await one.settled()
			one.instance.go('/admin/roster')
			await one.settled()
			expect(calls.map((call) => call.item.textContent)).toEqual(['Question bank', 'Roster'])
			expect(calls.every((call) => call.marked)).toBe(true)
			expect(calls.map((call) => call.options)).toEqual([
				{ block: 'nearest', inline: 'nearest' },
				{ block: 'nearest', inline: 'nearest' },
			])
		} finally {
			Element.prototype.scrollIntoView = bring
		}
	})

	test('an address no section owns is named after home and marks nothing, though it begins like a section', async () => {
		const one = setup({ token: 't0k' })
		await one.settled()
		one.instance.go('/admin/banker')
		expect(one.marked()).toEqual([])
		expect(one.heading()).toBe('Roster')
		one.instance.go('/admin/nowhere/deep')
		expect(one.marked()).toEqual([])
		expect(one.heading()).toBe('Roster')
	})

	test('the root of the console is home', async () => {
		const one = setup({ token: 't0k', start: '/admin/' })
		await one.settled()
		expect(one.marked()).toEqual([])
		expect(one.heading()).toBe('Roster')
	})

	test('a base with a slash at its end is straightened when the parts are given, and so are the links', async () => {
		const one = setup({ token: 't0k', base: '/admin/' })
		await one.settled()
		expect(element<HTMLAnchorElement>(one.target, 'nav .brand').getAttribute('href')).toBe('/admin/roster')
		expect(one.nav().map((link) => link.getAttribute('href'))).toEqual(['/admin/roster', '/admin/bank', '/admin/runs'])
		expect(one.marked()).toEqual(['Roster'])
	})

	test('a console at the daemon\'s root has no base in its links, and a section owns what is under it', async () => {
		const one = setup({ token: 't0k', base: '', start: '/roster' })
		await one.settled()
		expect(element<HTMLAnchorElement>(one.target, 'nav .brand').getAttribute('href')).toBe('/roster')
		expect(one.nav().map((link) => link.getAttribute('href'))).toEqual(['/roster', '/bank', '/runs'])
		one.instance.go('/runs/12')
		expect(one.marked()).toEqual(['Runs'])
	})

	test('the foot says the lane, the version and the build', async () => {
		const one = setup({ token: 't0k' })
		await one.settled()
		const foot = element(one.target, '.foot')
		expect(foot.querySelector('.lane')?.getAttribute('data-lane')).toBe('preview')
		expect(foot.querySelector('.lane')?.textContent?.trim()).toBe('preview')
		expect(foot.querySelector('.build')?.textContent).toBe('0.0.0\u00a0· abc1234')
		expect(foot.querySelector('.built')?.textContent).toBe(
			`Student build ${dateTime(Date.parse(meta.build!.builtAt), 'en')}`,
		)
	})

	test('the about toggle says what it opens, and a click opens and closes the lane and the version', async () => {
		const one = setup({ token: 't0k' })
		await one.settled()
		const toggle = element<HTMLButtonElement>(one.target, 'button.about-toggle')
		const foot = element(one.target, '#about')
		expect(toggle.getAttribute('aria-expanded')).toBe('false')
		expect(toggle.getAttribute('aria-controls')).toBe('about')
		expect(foot.classList.contains('open')).toBe(false)
		toggle.click()
		flushSync()
		expect(toggle.getAttribute('aria-expanded')).toBe('true')
		expect(foot.classList.contains('open')).toBe(true)
		toggle.click()
		flushSync()
		expect(toggle.getAttribute('aria-expanded')).toBe('false')
		expect(foot.classList.contains('open')).toBe(false)
	})

	test('the about toggle is named by its word, though the lane and a glyph are all it shows', async () => {
		const one = setup({ token: 't0k' })
		await one.settled()
		const toggle = element<HTMLButtonElement>(one.target, 'button[aria-controls=about]')
		expect(toggle.textContent).toContain(en['shell.about'])
	})

	test('the language and the theme of the page are the engine\'s', async () => {
		const one = setup({ token: 't0k' })
		await one.settled()
		const [english, indonesian] = elements<HTMLButtonElement>(one.target, '.segmented button')
		expect(english.getAttribute('aria-pressed')).toBe('true')
		indonesian.click()
		flushSync()
		expect(one.engine.text.locale).toBe('id')
		expect(indonesian.getAttribute('aria-pressed')).toBe('true')
		expect(element(one.target, 'nav').getAttribute('aria-label')).toBe('Navigasi utama')
		expect(one.heading()).toBe('Roster')
		expect(one.nav().map((link) => link.textContent)).toEqual(['Roster', 'Bank soal', 'Sesi'])
		one.instance.go('/admin/runs')
		expect(one.heading()).toBe('Sesi')

		// The button is named after the theme it changes to.
		const theme = element<HTMLButtonElement>(one.target, '.tools button.icon')
		const before = one.engine.theme.value
		expect(theme.getAttribute('aria-label')).toBe(before === 'dark' ? 'Light' : 'Dark')
		theme.click()
		flushSync()
		expect(one.engine.theme.value).toBe(before === 'dark' ? 'light' : 'dark')
		expect(theme.getAttribute('aria-label')).toBe(before === 'dark' ? 'Dark' : 'Light')
	})

	test('the bar offers the parts\' languages in their order, and the pressed one is the language of the words', async () => {
		const one = setup({ token: 't0k' })
		await one.settled()
		const buttons = () => elements<HTMLButtonElement>(one.target, '.segmented button')
		expect(buttons().map((button) => [button.textContent, button.getAttribute('lang')])).toEqual([
			['EN', 'en'],
			['ID', 'id'],
		])
		expect(buttons().map((button) => button.getAttribute('aria-pressed'))).toEqual(['true', 'false'])
		buttons()[1]!.click()
		flushSync()
		expect(one.engine.text.locale).toBe('id')
		expect(buttons().map((button) => button.getAttribute('aria-pressed'))).toEqual(['false', 'true'])
	})

	test('the language group is a group named by its word', async () => {
		const one = setup({ token: 't0k' })
		await one.settled()
		const group = element(one.target, '.segmented')
		expect(group.getAttribute('role')).toBe('group')
		expect(group.getAttribute('aria-label')).toBe(en['shell.language'])
	})

	test('a bar offered one language has just that one button', async () => {
		const one = setup({ token: 't0k', languages: ['id'] })
		await one.settled()
		const buttons = elements<HTMLButtonElement>(one.target, '.segmented button')
		expect(buttons.map((button) => [button.textContent, button.getAttribute('lang')])).toEqual([['ID', 'id']])
	})

	test('a bar offered no language has no language group, and the rest of the bar stands', async () => {
		const one = setup({ token: 't0k', languages: [] })
		await one.settled()
		expect(one.target.querySelector('.segmented')).toBeNull()
		expect(element(one.target, 'nav .brand')).not.toBeNull()
		expect(one.nav().map((link) => link.textContent)).toEqual(['Roster', 'Question bank', 'Runs'])
		expect([...one.target.querySelectorAll('.tools button')].map((button) => button.textContent)).toContain('Sign out')
	})

	test('signing out closes the gate and forgets the token', async () => {
		const one = setup({ token: 't0k' })
		await one.settled()
		const signout = [...one.target.querySelectorAll('.tools button')].find((button) => button.textContent === 'Sign out')
		signout!.click()
		flushSync()
		expect(one.engine.session.gate).toBe('none')
		expect(localStorage.getItem(KEY)).toBeNull()
		expect(one.target.querySelector('.console')).toBeNull()
		expect(one.target.querySelector('main.gate')).not.toBeNull()
	})

	test('signing out while the tree is open takes the whole console down, tree and all, and asks for a token', async () => {
		const one = setup({ token: 't0k', page: 'tree' })
		await one.settled()
		one.engine.ui.showTree('list')
		flushSync()
		element<HTMLButtonElement>(one.target, '#tree-toggle').click()
		flushSync()
		const signout = [...one.target.querySelectorAll('.tools button')].find((button) => button.textContent === 'Sign out')
		signout!.click()
		flushSync()
		expect(one.engine.session.gate).toBe('none')
		expect(one.target.querySelector('.console')).toBeNull()
		expect(element(one.target, 'main.gate #token')).not.toBeNull()
	})

	test('a page with a tree gets its toggle; the drawer opens, and Escape closes it and gives the focus back', async () => {
		const one = setup({ token: 't0k', page: 'tree' })
		await one.settled()
		const stop = one.engine.ui.showTree('list')
		flushSync()
		const toggle = element<HTMLButtonElement>(one.target, '#tree-toggle')
		expect(toggle.getAttribute('aria-controls')).toBe('list')
		expect(toggle.getAttribute('aria-expanded')).toBe('false')
		toggle.click()
		flushSync()
		expect(one.engine.ui.tree).toBe(true)
		expect(toggle.getAttribute('aria-expanded')).toBe('true')
		expect(element(one.target, '#tree-toggle .toggle-label').textContent).toBe('Close the list')

		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
		flushSync()
		expect(one.engine.ui.tree).toBe(false)
		expect(document.activeElement).toBe(toggle)

		stop()
		flushSync()
		expect(one.target.querySelector('#tree-toggle')).toBeNull()
	})

	test('escape does not close the tree while a question is on screen, and closes it once the question is answered', async () => {
		const one = setup({ token: 't0k', page: 'tree' })
		await one.settled()
		const stop = one.engine.ui.showTree('list')
		flushSync()
		element<HTMLButtonElement>(one.target, '#tree-toggle').click()
		flushSync()
		const question = one.engine.dialogs.ask({ title: 'Delete the fox?', options: [{ value: true, label: 'Delete' }] })
		flushSync()
		expect(one.engine.dialogs.shown).not.toBeNull()
		try {
			window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
			flushSync()
			// A question on screen has the first claim on Escape: the tree stands open behind it.
			expect(one.engine.ui.tree).toBe(true)
		} finally {
			// The question is settled either way, so the next test starts with no dialog shown.
			one.engine.dialogs.choose(0)
			await question
		}
		flushSync()
		expect(one.engine.dialogs.shown).toBeNull()
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
		flushSync()
		expect(one.engine.ui.tree).toBe(false)
		stop()
	})

	test('opening the tree brings the focus into the drawer once a frame has been drawn', async () => {
		const one = setup({ token: 't0k', page: 'tree' })
		await one.settled()
		const stop = one.engine.ui.showTree('list')
		flushSync()
		element<HTMLButtonElement>(one.target, '#tree-toggle').click()
		flushSync()
		// The drawer takes focus only once it is on screen: the shell focuses it in one frame.
		await new Promise((done) => requestAnimationFrame(done))
		expect(document.activeElement).toBe(element(one.target, '#list'))
		stop()
	})

	test('the page is drawn inside the main of the shell, and nowhere else', async () => {
		const one = setup({ token: 't0k' })
		await one.settled()
		const pages = elements(document.body, '.page')
		expect(pages).toHaveLength(1)
		expect(element(one.target, 'main#main').contains(pages[0]!)).toBe(true)
	})

	test('a daemon that serves another build is said once, with the reload the browser offers anyway', async () => {
		const one = setup({ token: 't0k', stale: true })
		await one.settled()
		expect(one.engine.versions.stale).toBe(true)
		const toasts = one.engine.toaster.items
		expect(toasts).toHaveLength(1)
		expect(toasts[0]!.message).toBe('A new version is available.')
		expect(toasts[0]!.duration).toBe(0)
		expect(toasts[0]!.action?.label).toBe('Reload')
		expect(document.body.textContent).toContain('A new version is available.')
	})

	test('a second ask of the versions says the stale toast again to nobody, and the toast\'s action reloads the page', async () => {
		const reload = window.location.reload
		let reloaded = 0
		window.location.reload = () => {
			reloaded += 1
		}
		try {
			const one = setup({ token: 't0k', stale: true })
			await one.settled()
			expect(one.engine.toaster.items).toHaveLength(1)
			await one.engine.versions.check()
			await one.settled()
			// Said once in the life of the page, whatever the daemon answers again.
			expect(one.engine.toaster.items).toHaveLength(1)
			element<HTMLButtonElement>(one.target, '.toast button.action').click()
			flushSync()
			expect(reloaded).toBe(1)
		} finally {
			window.location.reload = reload
		}
	})

	test('the daemon serving this very build is said by nobody', async () => {
		const one = setup({ token: 't0k' })
		await one.settled()
		expect(one.engine.versions.build?.id).toBe('abc1234')
		expect(one.engine.toaster.items).toEqual([])
	})
})

describe('the lost page', () => {
	test('names the address after the base, and leads back to home', async () => {
		const one = setup({ token: 't0k', page: 'lost', start: '/admin/nowhere/deep' })
		await one.settled()
		const lost = element(one.target, '.lost')
		expect(lost.textContent).toContain('No such page')
		expect(lost.textContent).toContain('Nothing lives at /nowhere/deep.')
		const back = element<HTMLAnchorElement>(lost, 'a.button.quiet.md')
		expect(back.getAttribute('href')).toBe('/admin/roster')
		expect(back.textContent).toBe('Back to the roster')
		expect(back.hasAttribute('data-preload')).toBe(true)
	})

	test('under a section keeps the bar on that section, names it above the page, and leads home unmarked', async () => {
		const one = setup({ token: 't0k', page: 'lost', start: '/admin/bank/nowhere' })
		await one.settled()
		const lost = element(one.target, '.lost')
		expect(lost.textContent).toContain('/bank/nowhere')
		expect(one.marked()).toEqual(['Question bank'])
		expect(one.heading()).toBe('Question bank')
		const back = element<HTMLAnchorElement>(lost, 'a.button.quiet.md')
		expect(back.getAttribute('href')).toBe('/admin/roster')
		expect(back.getAttribute('aria-current')).toBeNull()
	})

	test('at the daemon\'s root a lost page names the address as it is, and leads home unmarked', async () => {
		const one = setup({ token: 't0k', base: '', page: 'lost', start: '/bank/nowhere' })
		await one.settled()
		const lost = element(one.target, '.lost')
		expect(lost.textContent).toContain('Nothing lives at /bank/nowhere.')
		const back = element<HTMLAnchorElement>(lost, 'a.button.quiet.md')
		expect(back.getAttribute('href')).toBe('/roster')
		expect(back.getAttribute('aria-current')).toBeNull()
	})

	test('of the console\'s root is shown as a slash', async () => {
		const one = setup({ token: 't0k', page: 'lost', start: '/admin/' })
		await one.settled()
		expect(element(one.target, '.lost').textContent).toContain('Nothing lives at /.')
	})
})

describe('the parts', () => {
	test('read without a provider throw, with the way to give them', () => {
		const target = document.body.appendChild(document.createElement('div'))
		expect(() => mount(NoParts, { target })).toThrow('console parts are missing: provideParts() them above this page')
		target.remove()
	})
})
