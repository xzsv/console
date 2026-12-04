<script lang='ts'>
	// A label, the control under it, its hint and what is wrong with it. A field stays quiet
	// until it was left once or a save was refused; then the daemon's reasons for it show here.
	import { fieldIssues } from './issues.svelte.ts'
	import type { FieldProps } from './props.ts'
	import { submitted } from './submit.svelte.ts'
	import { useWords } from './words.svelte.ts'

	let { id, label, name, issues, hint, optional = false, children }:
		FieldProps = $props()

	const words = useWords()
	let touched = $state(false)
	const shared = $derived(issues ?? fieldIssues())
	// The daemon's path arrives as JSON, where the place of an array is written as text.
	const mine = $derived(
		shared.filter((issue) =>
			issue.path.length === name.length
			&& issue.path.every((part, at) => String(part) === String(name[at]))
		),
	)
	const invalid = $derived((touched || submitted()) && mine.length > 0)
	const describedBy = $derived(
		[
			...(hint === undefined ? [] : [`${id}-hint`]),
			...(invalid ? [`${id}-issue`] : []),
		].join(' ') || undefined,
	)
</script>

<div class='field' class:invalid data-field={name.join('.')}>
	<label for={id}>
		{label}
		{#if optional}<span class='optional'> ({words.optional()})</span>{/if}
	</label>
	{@render children({ invalid, describedBy, touch: () => (touched = true) })}
	{#if hint !== undefined}
		<p id='{id}-hint' class='hint'>{hint}</p>
	{/if}
	{#if invalid}
		<ul id='{id}-issue' class='issues'>
			{#each mine as issue}
				<li>{issue.message}</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.field {
		display: grid;
		gap: 4px;
		/* Packed under its label: beside a taller field the rows would otherwise be spread apart. */
		align-content: start;
		min-width: 0;
	}
	label {
		font-size: 13px;
		font-weight: 500;
		letter-spacing: 0.01em;
		color: var(--ink-dim);
	}
	.optional {
		font-weight: 400;
		color: var(--ink-muted);
	}
	.hint {
		margin: 0;
		font-size: 12px;
		line-height: 1.5;
		color: var(--ink-muted);
	}
	.issues {
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: 12px;
		line-height: 1.5;
		color: var(--danger);
	}
	.issues li + li {
		margin-top: 2px;
	}
</style>
