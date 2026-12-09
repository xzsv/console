<script lang='ts'>
	// The chrome around every page: where you are (navigation), which lane and build you are
	// talking to, language and theme, and the way out. Pages render inside <main>.
	// Everything below comes from the parts (the app's `provideParts()`): the engine behind the
	// pages, and what the app says of itself. The links are plain anchors under the console's base,
	// so the shell never imports a router: the one the app made reads the address, and answers for
	// the clicks.
	import { Toasts } from '@xzsv/notify'
	import { watchVersions } from '@xzsv/versions'
	import { untrack, type Snippet } from 'svelte'
	import Button from './Button.svelte'
	import { dateTime } from './time.ts'
	import Dialogs from './Dialogs.svelte'
	import Gate from './Gate.svelte'
	import { useParts } from './parts.svelte.ts'

	let { children }: { children: Snippet } = $props()
	const {
		session,
		text,
		theme,
		ui,
		dialogs,
		toaster,
		versions,
		router,
		base,
		lane,
		brand,
		languages,
		sections,
	} = useParts()

	const path = $derived(router.route.pathname)
	// A section owns the addresses under its own: `/languages/id/roster.title` is a line of the
	// languages, though the key in it names another section. The one rule serves the mark on the
	// bar and the name above the page.
	/** Whether the open address is this section's own, or lives under it. */
	const owns = (to: string): boolean => path === `${base}${to}` || path.startsWith(`${base}${to}/`)
	const home = `${base}${sections[0].to}`
	const section = $derived(sections.find((item) => owns(item.to)) ?? sections[0])
	// On a narrow bar the row of sections scrolls: the one that is open is brought into view, so the
	// bar never stands on a cut-off name.
	let row = $state<HTMLUListElement>()
	$effect(() => {
		void section
		untrack(() => row?.querySelector<HTMLElement>('.item.active')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }))
	})
	const dark = $derived(theme.value === 'dark')
	const build = $derived(session.meta?.build ?? null)
	const labels = $derived({
		region: text.t('toast.region'),
		close: text.t('toast.close'),
		actionsAvailable: text.t('toast.actions'),
		announcements: text.t('toast.live'),
	})

	// On a narrow screen the list is a drawer over the page, and behaves as one thing: opening it
	// brings focus into it, closing it gives focus back to its toggle, and Escape closes it.
	/** Whether the lane and the version stand open under the bar, where the bar is too narrow to hold them. */
	let about = $state(false)

	// Which build the daemon serves, asked when the page opens and whenever its tab returns.
	$effect(() => watchVersions(versions))

	// Said once in the life of a page: the daemon serves a build this page did not come from. The
	// toast waits to be dismissed, and its action is the reload the browser offers anyway.
	let told = false
	$effect(() => {
		if (!versions.stale || told) return
		told = true
		untrack(() =>
			toaster.push({
				message: text.t('shell.stale'),
				duration: 0,
				action: { label: text.t('shell.reload'), run: () => location.reload() },
			}),
		)
	})

	let wasOpen = false
	$effect(() => {
		const open = ui.tree
		if (open) {
			const drawer = ui.drawer
			// Once it is on screen: its style says hidden until the browser has drawn the first frame
			// of its slide, and nothing hidden takes focus.
			untrack(() => requestAnimationFrame(() => document.getElementById(drawer)?.focus()))
		} else if (wasOpen) {
			document.getElementById('tree-toggle')?.focus()
		}
		wasOpen = open
	})

	function onKeydown(event: KeyboardEvent): void {
		// A question on screen has the first claim on Escape.
		if (event.key !== 'Escape' || !ui.tree || dialogs.shown !== null) return
		event.preventDefault()
		ui.setTree(false)
	}
</script>

<svelte:window onkeydown={onKeydown} />

<!-- The one dialog and the one toast region sit outside the gate: a refusal to open is said here too. -->
{#if session.gate !== 'open'}
	<Gate />
{:else}
	<div class='console'>
		<a class='skip' href='#main'>{text.t('shell.skip')}</a>
		<nav class='nav' aria-label={text.t('shell.main')}>
			<a href={home} class='brand' aria-current={path === home ? 'page' : undefined} data-preload=''>
				<span class='name'>{brand.name}</span>
				<span class='eyebrow'>{brand.eyebrow}</span>
			</a>
			<!-- Under 640px wide the bar cannot hold the lane and the version: the lane opens them. Wider, this
			     button is not shown, and the foot below stands in the bar, or at the foot of the side bar. -->
			<Button
				variant='quiet'
				size='sm'
				class='about-toggle'
				aria-expanded={about}
				aria-controls='about'
				onclick={() => (about = !about)}
			>
				<span class='lane' data-lane={session.meta?.lane ?? lane}>
					<span class='dot' aria-hidden='true'></span>
					{session.meta?.lane ?? '…'}
				</span>
				<span class='visually-hidden'>{text.t('shell.about')}</span>
				<svg class='glyph chevron' viewBox='0 0 16 16' width='12' height='12' aria-hidden='true'>
					<path d='M4 6l4 4 4-4' />
				</svg>
			</Button>
			<ul class='items' bind:this={row}>
				{#each sections as item (item.key)}
					<li>
						<a href={`${base}${item.to}`} class='item' class:active={owns(item.to)} aria-current={owns(item.to) ? 'page' : undefined} data-preload=''>{text.t(item.key)}</a>
					</li>
				{/each}
			</ul>
			<div class='foot' id='about' class:open={about}>
				<span class='lane' data-lane={session.meta?.lane ?? lane}>
					<span class='dot' aria-hidden='true'></span>
					{session.meta?.lane ?? '…'}
				</span>
				{#if session.meta !== null}
					<!-- The app's own version, and the commit of what was built for students. -->
					<span class='mono build'>{session.meta.version}{#if build !== null}&nbsp;· {build.id}{/if}</span>
					{#if build !== null}
						<span class='built'>{text.t('shell.built', { when: dateTime(Date.parse(build.builtAt), text.locale) })}</span>
					{/if}
				{/if}
			</div>
		</nav>
		<div class='body'>
			<header class='topbar'>
				{#if ui.hasTree}
					<Button
						id='tree-toggle'
						size='sm'
						class='tree-toggle'
						aria-expanded={ui.tree}
						aria-controls={ui.drawer}
						aria-label={text.t(ui.tree ? 'shell.closeTree' : 'shell.tree')}
						onclick={() => ui.toggleTree()}
					>
						<!-- An icon and a word: on a phone only the icon stays, and the name above it is read instead. -->
						<svg class='glyph' viewBox='0 0 16 16' width='16' height='16' aria-hidden='true'>
							{#if ui.tree}
								<path d='M4 4l8 8M12 4l-8 8' />
							{:else}
								<path d='M2.5 4.5h11M2.5 8h11M2.5 11.5h11' />
							{/if}
						</svg>
						<span class='toggle-label'>{text.t(ui.tree ? 'shell.closeTree' : 'shell.tree')}</span>
					</Button>
				{/if}
				<h1 class='section'>{text.t(section.key)}</h1>
				<div class='tools'>
					{#if languages.length > 0}
						<div class='segmented' role='group' aria-label={text.t('shell.language')}>
							{#each languages as language (language)}
								<button
									type='button'
									lang={language}
									aria-pressed={text.locale === language}
									onclick={() => text.set(language)}
								>
									{language.toUpperCase()}
								</button>
							{/each}
						</div>
					{/if}
					<button
						type='button'
						class='icon'
						aria-label={text.t(dark ? 'shell.light' : 'shell.dark')}
						title={text.t(dark ? 'shell.light' : 'shell.dark')}
						onclick={() => theme.set(dark ? 'light' : 'dark')}
					>
						{#if dark}
							<svg viewBox='0 0 16 16' width='16' height='16' aria-hidden='true'>
								<circle cx='8' cy='8' r='3' />
								<path d='M8 1v2M8 13v2M1 8h2M13 8h2M3 3l1.4 1.4M11.6 11.6L13 13M13 3l-1.4 1.4M4.4 11.6L3 13' />
							</svg>
						{:else}
							<svg viewBox='0 0 16 16' width='16' height='16' aria-hidden='true'>
								<path d='M13.5 9.5A6 6 0 0 1 6.5 2.5a6 6 0 1 0 7 7Z' />
							</svg>
						{/if}
					</button>
					<Button size='sm' onclick={() => session.leave()}>{text.t('shell.signout')}</Button>
				</div>
			</header>
			<main id='main' class='main'>
				{@render children()}
			</main>
		</div>
	</div>
{/if}
<Dialogs {dialogs} {toaster} />
<Toasts {toaster} {labels} placement='bottom-end' />

<style>
	.console {
		display: grid;
		grid-template-columns: 240px minmax(0, 1fr);
		height: 100dvh;
	}
	.skip {
		position: fixed;
		top: 8px;
		left: 8px;
		z-index: 100;
		padding: 8px 12px;
		border-radius: var(--r-sm);
		background: var(--accent);
		color: var(--on-accent);
		transform: translateY(-200%);
	}
	.skip:focus {
		transform: none;
	}
	.nav {
		display: flex;
		flex-direction: column;
		gap: 16px;
		padding: 16px 12px;
		border-right: 1px solid var(--line);
		background: var(--surface);
		overscroll-behavior: contain;
		overflow-y: auto;
	}
	.nav :global(.brand) {
		display: flex;
		align-items: baseline;
		gap: 8px;
		padding: 0 12px;
		color: var(--ink);
		text-decoration: none;
	}
	.name {
		font-family: var(--font-display);
		font-size: 20px;
		font-weight: 600;
		letter-spacing: -0.01em;
	}
	.items {
		display: grid;
		gap: 2px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.nav :global(.item) {
		display: block;
		padding: 8px 12px;
		border-left: 2px solid transparent;
		border-radius: 0 var(--r-sm) var(--r-sm) 0;
		color: var(--ink-dim);
		text-decoration: none;
		transition:
			background-color 80ms,
			color 80ms;
	}
	.nav :global(.item:hover) {
		background: var(--raised);
		color: var(--ink);
	}
	.nav :global(.item.active) {
		border-left-color: var(--accent);
		background: color-mix(in oklab, var(--accent) 10%, transparent);
		color: var(--ink);
	}
	.nav :global(.item:focus-visible),
	.nav :global(.brand:focus-visible) {
		outline: 3px solid var(--focus);
		outline-offset: 2px;
	}
	.nav :global(.about-toggle) {
		display: none;
	}

	.foot {
		display: grid;
		gap: 4px;
		margin-top: auto;
		padding: 0 12px;
		font-size: 12px;
		color: var(--ink-muted);
	}
	.lane {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		width: fit-content;
	}
	.dot {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: var(--warning);
	}
	.lane[data-lane='prod'] .dot {
		background: var(--success);
	}
	.build {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.body {
		display: grid;
		grid-template-rows: 48px minmax(0, 1fr);
		min-width: 0;
		/* A grid row grows with its content unless told not to: the pages scroll inside themselves. */
		min-height: 0;
	}
	.topbar {
		display: flex;
		align-items: center;
		gap: 16px;
		padding: 0 16px;
		border-bottom: 1px solid var(--line);
	}
	.section {
		margin: 0;
		font-family: var(--font-display);
		font-size: 16px;
		font-weight: 500;
	}
	.glyph {
		flex: none;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.5;
		stroke-linecap: round;
	}
	.topbar :global(.tree-toggle) {
		display: none;
	}
	.tools {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-left: auto;
	}
	.segmented {
		display: inline-flex;
		border: 1px solid var(--line);
		border-radius: var(--r-sm);
		overflow: hidden;
	}
	.segmented button,
	.icon {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		height: 28px;
		border: 0;
		background: transparent;
		color: var(--ink-muted);
		font: inherit;
		font-size: 12px;
		font-weight: 500;
		cursor: pointer;
		transition:
			background-color 80ms,
			color 80ms;
	}
	.segmented button {
		width: 36px;
	}
	.segmented button + button {
		border-left: 1px solid var(--line);
	}
	.segmented button[aria-pressed='true'] {
		background: var(--card);
		color: var(--ink);
	}
	.icon {
		width: 28px;
		border-radius: var(--r-sm);
	}
	.icon:hover,
	.segmented button:hover {
		background: var(--raised);
		color: var(--ink);
	}
	.icon svg {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.5;
		stroke-linecap: round;
	}
	.segmented button:focus-visible,
	.icon:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 2px;
	}
	.main {
		display: grid;
		grid-template-rows: minmax(0, 1fr);
		min-width: 0;
		min-height: 0;
	}
	@media (max-width: 1024px) {
		.console {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: auto minmax(0, 1fr);
		}
		.nav {
			flex-direction: row;
			flex-wrap: wrap;
			align-items: center;
			padding: 0 8px;
			border-right: 0;
			overflow-x: auto;
		}
		.items {
			display: flex;
			flex: 1 1 0;
			min-width: 0;
			overflow-x: auto;
		}
		/* On a narrow bar the row of sections is cut off at its end: a fade says so, and goes once that end is
		   reached. Only where a scroll can drive an animation; elsewhere the cut-off section is the cue, as it was. */
		@supports (animation-timeline: scroll()) {
			.items {
				--fade-size: 2rem;
				mask:
					linear-gradient(black, black) no-clip subtract,
					linear-gradient(to right, black, transparent) 0 0 / var(--fade-start) 100% no-repeat no-clip,
					linear-gradient(to right, transparent, black) 100% 0 / var(--fade-end) 100% no-repeat no-clip;
				animation:
					reveal-fade-start linear both,
					hide-fade-end linear both;
				animation-timeline: scroll(self inline);
				animation-range: 0 var(--fade-size), calc(100% - var(--fade-size)) 100%;
				scroll-padding-inline: var(--fade-size);
			}
		}
		.nav :global(.item) {
			border-left: 0;
			border-radius: var(--r-sm);
		}
		.nav :global(.item.active) {
			box-shadow: inset 0 -2px var(--accent);
		}
		.nav :global(.item:focus-visible) {
			outline-offset: -2px;
		}
		.foot {
			display: none;
		}
		.topbar :global(.tree-toggle) {
			display: inline-flex;
		}
	}
		/* From a small tablet up, the lane and the version are the last thing in the bar. Under 640px the bar cannot
	   hold them: there the lane is a button that opens the version under the bar. */
	@media (min-width: 640px) and (max-width: 1024px) {
		.foot {
			display: grid;
			gap: 0;
			margin: 0 0 0 auto;
			padding: 0 8px 0 12px;
			white-space: nowrap;
		}
		.foot .built {
			display: none;
		}
	}

	@media (max-width: 639px) {
		.nav :global(.about-toggle) {
			display: inline-flex;
			flex: none;
			gap: 6px;
		}
		.foot.open {
			display: grid;
			flex: 0 0 100%;
			gap: 2px;
			margin: 0;
			padding: 8px 12px 10px;
			border-top: 1px solid var(--line);
		}
		.foot .lane {
			display: none;
		}
		.chevron {
			transition: transform 150ms ease-out;
		}
		.nav :global(.about-toggle[aria-expanded='true'] .chevron) {
			transform: rotate(180deg);
		}
	}

/* A phone: the bar holds a toggle, the name of the section and the tools, and nothing pushes the page wide. */
	@media (max-width: 560px) {
		.nav {
			gap: 8px;
		}
		.nav :global(.brand) {
			padding: 0 4px;
		}
		.nav :global(.brand .eyebrow),
		.toggle-label {
			display: none;
		}
		.nav :global(.item) {
			padding: 8px 10px;
		}
		.topbar {
			gap: 8px;
			padding: 0 12px;
		}
		.section {
			min-width: 0;
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
		}
		.tools {
			gap: 6px;
		}
	}

	/* The narrowest phones: every section still has its whole name in the bar. */
	@media (max-width: 360px) {
		.nav :global(.item) {
			padding-inline: 6px;
		}
	}

	/* The fade at each end of the console's row of sections. Registered, so that a scroll can move it: a custom
	   property that is not registered does not interpolate. */
	@property --fade-start {
		syntax: '<length>';
		inherits: false;
		initial-value: 0px;
	}

	@property --fade-end {
		syntax: '<length>';
		inherits: false;
		initial-value: 0px;
	}

	@keyframes reveal-fade-start {
		to {
			--fade-start: var(--fade-size);
		}
	}

	@keyframes hide-fade-end {
		from {
			--fade-end: var(--fade-size);
		}
	}
</style>
