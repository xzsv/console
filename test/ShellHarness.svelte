<script lang='ts'>
	// The shell under one provider of parts, on an address a test can move. The engine and what
	// the test says of its console are the test's own: the shell must not care which app made them.
	import { flushSync } from 'svelte'
	import NotFound from '../src/NotFound.svelte'
	import { provideParts, type ConsoleSpec, type Engine } from '../src/parts.svelte.ts'
	import Shell from '../src/Shell.svelte'

	let {
		engine,
		spec,
		start = '/admin/roster',
		page = 'home',
	}: {
		engine: Engine
		spec: ConsoleSpec<string>
		start?: string | undefined
		page?: 'home' | 'lost' | 'tree' | undefined
	} = $props()

	// svelte-ignore state_referenced_locally -- the first address is read once, as an app's is
	const route = $state({ pathname: start })
	const router = { route }

	// svelte-ignore state_referenced_locally -- the parts are given once, as an app's root gives them
	provideParts({ ...engine, ...spec, router })

	/** What the app's router does on a navigation: the address bar changes, and the shell follows. */
	export function go(path: string): void {
		route.pathname = path
		flushSync()
	}
</script>

<Shell>
	{#if page === 'lost'}
		<NotFound />
	{:else if page === 'tree'}
		<p class='page'>A page with a list</p>
		<aside id='list' tabindex='-1'>The list</aside>
	{:else}
		<p class='page'>A page of the app</p>
	{/if}
</Shell>
