// What every test of a rendered component needs: one harness on a fresh element of the body, and
// the kit's three words behind reactive state so a test can switch language the way a reader does.
import { flushSync, mount, unmount } from 'svelte'
import type { Component } from 'svelte'
import type { Words } from '../src/index.ts'

export type Mounted = {
	target: HTMLElement
	instance: Record<string, any>
	takeDown(): void
}

/** Mounts one harness, flushes it, and gives the test a way to take it down. */
export function mountHarness<Props extends Record<string, any>>(component: Component<Props>, props: Props): Mounted {
	const target = document.body.appendChild(document.createElement('div'))
	const instance = mount(component, { target, props }) as Record<string, any>
	flushSync()
	return {
		target,
		instance,
		takeDown() {
			unmount(instance)
			target.remove()
		},
	}
}

/** The first element a selector finds; the test that asks for one that is missing fails here, with the selector in the message. */
export function element<T extends Element = HTMLElement>(root: Element, selector: string): T {
	const found = root.querySelector<T>(selector)
	if (found === null) throw new Error(`no ${selector} in ${root.outerHTML.slice(0, 400)}`)
	return found
}

export function elements<T extends Element = HTMLElement>(root: Element, selector: string): T[] {
	return [...root.querySelectorAll<T>(selector)]
}

export const language = $state({ code: 'id' })

export const words: Words = {
	optional: () => (language.code === 'id' ? 'opsional' : 'optional'),
	none: () => (language.code === 'id' ? 'tidak ada' : 'none'),
	loading: () => (language.code === 'id' ? 'memuat' : 'loading'),
}

export function speak(code: 'id' | 'en'): void {
	language.code = code
}
