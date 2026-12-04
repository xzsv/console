<script lang='ts'>
	// One shape for "there is nothing here": why, in a line, and the way out when there is one.
	import type { NoticeProps } from './props.ts'

	let { title, body, tone = 'empty', children }: NoticeProps = $props()
</script>

<div
	class='notice'
	data-tone={tone}
	role={tone === 'danger' ? 'status' : undefined}
>
	<p class='title'>{title}</p>
	{#if body !== undefined}
		<p class='body'>{body}</p>
	{/if}
	{#if children !== undefined}
		<div class='actions'>{@render children()}</div>
	{/if}
</div>

<style>
	.notice {
		display: grid;
		justify-items: center;
		gap: 8px;
		max-width: 36ch;
		margin: auto;
		padding: 24px;
		text-align: center;
	}
	.title {
		margin: 0;
		font-family: var(--font-display);
		font-size: 16px;
		font-weight: 500;
		line-height: 1.3;
		text-wrap: balance;
	}
	.body {
		margin: 0;
		font-size: 13px;
		line-height: 1.6;
		color: var(--ink-muted);
		text-wrap: pretty;
	}
	.notice[data-tone="danger"] .title {
		color: var(--danger);
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px;
		margin-top: 8px;
	}
</style>
