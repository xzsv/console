<script lang='ts' generics='T extends string | number | null'>
	// One choice out of a few. The arrow is drawn in CSS so the control needs no image.
	import Field from './Field.svelte'
	import type { SelectFieldProps } from './props.ts'
	import { useWords } from './words.svelte.ts'

	let {
		id,
		label,
		name,
		choices,
		value = $bindable('' as T),
		none,
		issues,
		hint,
		optional = false,
	}: SelectFieldProps<T> = $props()

	const words = useWords()
</script>

<Field {id} {label} {name} {issues} {hint} {optional}>
	{#snippet children({ invalid, describedBy, touch })}
		<div class='select'>
			<select
				{id}
				class='control'
				bind:value
				aria-invalid={invalid}
				aria-describedby={describedBy}
				onblur={touch}
			>
				{#if none !== undefined}
					<option value={none}>{words.none()}</option>
				{/if}
				{#each choices as choice (String(choice.value))}
					<option value={choice.value}>{choice.label}</option>
				{/each}
			</select>
		</div>
	{/snippet}
</Field>

<style>
	.select {
		position: relative;
	}
	select {
		appearance: none;
		padding-right: 32px;
	}
	.select::after {
		content: "";
		position: absolute;
		top: 50%;
		right: 12px;
		width: 8px;
		height: 8px;
		border-right: 1.5px solid var(--ink-muted);
		border-bottom: 1.5px solid var(--ink-muted);
		transform: translateY(-70%) rotate(45deg);
		pointer-events: none;
	}
</style>
