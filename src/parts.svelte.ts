// The parts of a console, handed down once from its root and read anywhere below: the engine
// behind the pages (what the daemon said, the words and their language, the one dialog, the one
// toaster, the theme, the tree and the versions) and what the app says of itself (its lane, where
// its console lives, what it is called, its languages and its sections). None of it is a global, so
// a test builds its own set, and the shell never imports a router: it reads the address from the
// one the app made.

import type { Confirm } from '@xzsv/dialog'
import type { Toaster } from '@xzsv/notify'
import type { Versions } from '@xzsv/versions'
import { getContext, setContext } from 'svelte'
import type { Session } from './session.svelte.ts'
import type { Text, ThemeSwitch } from './text.svelte.ts'
import type { Ui } from './ui.svelte.ts'

/** One section of the bar: the key of its name in the app's words, and where it lives under the console's base, as the app's routes name it (`/roster`). */
export type Section = {
	readonly key: string
	readonly to: string
}

/** The lanes a console is built for, in the daemon's words. */
export type Lane = 'dev' | 'preview' | 'prod'

/** What the chrome reads of what the daemon's `/meta` answers. An app's own `Meta` may say more. */
export type DaemonMeta = {
	readonly lane: string
	/** The app's own version, as its package names it. */
	readonly version: string
	/** The commit of what was built; `null` when the daemon does not serve a build. */
	readonly build: { readonly id: string; readonly builtAt: string } | null
}

/** What the shell asks of the app's router: the address bar, base included (`/admin/roster`). */
export type Router = {
	readonly route: {
		readonly pathname: string
	}
}

/** The engine behind the pages, made once by the app. `Meta` is what its daemon's `/meta` answers, `L` the languages it speaks. */
export type Engine<Meta extends DaemonMeta = DaemonMeta, L extends string = string> = {
	readonly text: Text<L>
	readonly session: Session<Meta>
	readonly dialogs: Confirm
	readonly toaster: Toaster
	readonly ui: Ui
	readonly theme: ThemeSwitch
	readonly versions: Versions
}

/** What the bar calls the app: its name, and the smaller word under it. */
export type Brand = {
	readonly name: string
	readonly eyebrow: string
}

/**
 * What the app says of itself. No page changes any of it. `L` is the engine's languages, so the bar
 * cannot offer one the texts lack.
 */
export type ConsoleSpec<L extends string = string> = {
	/** The lane this build talks to. The gate and the bar say it before the daemon has answered. */
	readonly lane: Lane
	/**
	 * Where the console lives on the daemon (`/admin`), or an empty string when it is the daemon's
	 * root. A slash at either end is dropped when the parts are given.
	 */
	readonly base: string
	readonly brand: Brand
	/** The program whose command makes a token (`pi27`). The gate, switched off for want of one, says `{program} token --lane {lane}`. */
	readonly program: string
	/**
	 * The languages the bar offers, in its order, each a button named by its code in capitals (`EN`,
	 * `ID`). None, and the bar has no such group.
	 */
	readonly languages: readonly L[]
	/**
	 * The sections of the bar, in their order. The first is home: the brand leads there, a lost
	 * page leads back there, and an address no section owns is named after it. A section owns its
	 * own address and everything under it.
	 */
	readonly sections: readonly [Section, ...Section[]]
}

/** All the parts, as the shell and the pages read them. `R` is the app's router, handed as it is. */
export type Parts<Meta extends DaemonMeta = DaemonMeta, L extends string = string, R extends Router = Router> =
	Engine<Meta, L> & ConsoleSpec<L> & {
		readonly router: R
	}

const KEY = Symbol('console.parts')

/** A base with no slash at either end and one in front, unless it names the daemon's root. */
function neat(base: string): string {
	const inner = base.replace(/^\/+|\/+$/g, '')
	return inner === '' ? '' : `/${inner}`
}

/** Called once, in the root of the console, above the shell and every page. */
export function provideParts<Meta extends DaemonMeta, L extends string, R extends Router>(parts: Parts<Meta, L, R>): void {
	const base = neat(parts.base)
	setContext(KEY, base === parts.base ? parts : { ...parts, base })
}

/**
 * The parts given above, read at their narrowest: a page asks for what it uses (a `Text` of the
 * app's languages, a `Session` of its `Meta`), and the shell for the same object with wider types.
 * A page that reads them without a provider is wired wrong, so this throws.
 */
export function useParts<Meta extends DaemonMeta = DaemonMeta, L extends string = string, R extends Router = Router>(): Parts<Meta, L, R> {
	const parts = getContext<Parts<Meta, L, R> | undefined>(KEY)
	if (parts === undefined) {
		throw new Error('console parts are missing: provideParts() them above this page')
	}
	return parts
}
