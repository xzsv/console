<script lang='ts'>
	// The suite's field (`@xzsv/field`), in the console's clothes: a label, the control under it,
	// its hint and what is wrong with it. A field stays quiet until it was left once or a save was
	// refused; the reasons are the form's, given once through `provideForm` or field by field.
	import { Field as SuiteField } from '@xzsv/field'
	import type { FieldProps } from './props.ts'
	import { useWords } from './words.svelte.ts'

	let { id, label, name, issues, hint, optional = false, children: content }:
		FieldProps = $props()

	const words = useWords()
</script>

<SuiteField
	{id}
	{label}
	{name}
	{issues}
	{hint}
	optional={optional ? words.optional() : undefined}
	class='field console-field'
>
	{#snippet children(field)}
		{@render content(field)}
	{/snippet}
</SuiteField>

<style>
	/* The console's colours, told to the suite's field through its own knobs. */
	:global(.console-field) {
		--xz-field-label-color: var(--ink-dim);
		--xz-field-note-color: var(--ink-muted);
		--xz-field-issue-color: var(--danger);
	}
</style>
