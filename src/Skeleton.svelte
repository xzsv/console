<script lang='ts'>
	// Placeholder bars in the shape of what is coming, so a pane holds still while it loads.
	import type { SkeletonProps } from './props.ts'
	import { useWords } from './words.svelte.ts'

	let { rows = 6, shape = 'rows' }: SkeletonProps = $props()

	const words = useWords()
	const widths = [62, 44, 70, 38, 56, 48, 64, 42]
</script>

<div class='skeleton {shape}' role='status' aria-busy='true'>
	<span class='visually-hidden'>{words.loading()}</span>
	{#if shape === 'form'}
		{#each { length: rows } as _, index (index)}
			<span
				class='bar label'
				style:width='{(widths[index % 8] ?? 0) / 2}%'
			></span>
			<span class='bar input'></span>
		{/each}
	{:else}
		{#each { length: rows } as _, index (index)}
			<span class='bar' style:width='{widths[index % 8] ?? 0}%'></span>
		{/each}
	{/if}
</div>

<style>
	.skeleton {
		display: grid;
		gap: 12px;
		padding: 16px;
	}
	.form {
		gap: 8px;
	}
	.bar {
		display: block;
		height: 28px;
		border-radius: var(--r-sm);
		background: linear-gradient(
			90deg,
			var(--raised) 25%,
			var(--card) 50%,
			var(--raised) 75%
		);
		background-size: 200% 100%;
		animation: shimmer 1400ms linear infinite;
	}
	.label {
		height: 10px;
		margin-top: 8px;
		border-radius: 4px;
	}
	.input {
		width: 100%;
		height: 36px;
	}
	.table .bar {
		height: 36px;
	}
	@keyframes shimmer {
		from {
			background-position: 200% 0;
		}
		to {
			background-position: -200% 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.bar {
			animation: none;
		}
	}
</style>
