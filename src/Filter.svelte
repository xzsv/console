<script lang='ts'>
	// A row of filters as toggles, each with how many lines it holds. The pressed one is shown by
	// its fill and its edge as well as its colour, and the state is read from the attribute it is
	// announced by, so the two cannot disagree.
	import type { FilterProps } from './props.ts'

	let { label, options, value = $bindable('all') }: FilterProps = $props()
</script>

<div class='filters' role='group' aria-label={label}>
	{#each options as option (option.key)}
		<button
			type='button'
			class='chip'
			aria-pressed={value === option.key}
			onclick={() => (value = option.key)}
		>
			{option.label}
			<span class='num'>{option.count}</span>
		</button>
	{/each}
</div>

<style>
	.filters {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 28px;
		padding: 0 10px;
		border: 1px solid transparent;
		border-radius: 999px;
		background: none;
		color: var(--ink-dim);
		font: inherit;
		font-size: 12px;
		white-space: nowrap;
		cursor: pointer;
	}
	.num {
		color: var(--ink-muted);
		font-variant-numeric: tabular-nums;
	}
	.chip:hover {
		background: var(--raised);
		color: var(--ink);
	}
	.chip[aria-pressed="true"] {
		border-color: var(--accent);
		background: var(--raised);
		color: var(--ink);
		font-weight: 500;
	}
	.chip[aria-pressed="true"] .num {
		color: inherit;
	}
	.chip:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 2px;
	}
</style>
