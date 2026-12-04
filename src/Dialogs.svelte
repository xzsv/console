<script lang='ts'>
	// Every question the console asks is this one native dialog. It opens when a question is
	// waiting and closes when it is answered; Escape and the backdrop count as "neither" unless
	// the question has to be resolved. Nothing behind it can be reached while it is open.
	import Button from './Button.svelte'
	import type { DialogsProps } from './props.ts'

	let { dialogs, toaster }: DialogsProps = $props()
	let dialog: HTMLDialogElement

	$effect(() => {
		const release = dialogs.shown === null ? null : toaster.hold()
		if (dialogs.shown !== null) {
			if (!dialog.open) dialog.showModal()
			dialog.querySelector<HTMLButtonElement>('button')?.focus()
		} else if (dialog.open) {
			dialog.close()
		}
		return () => {
			release?.()
		}
	})

	function keep(event: Event): void {
		if (dialogs.shown?.closedby === 'none') event.preventDefault()
	}
</script>

<dialog
	bind:this={dialog}
	class='dialog'
	aria-labelledby='question'
	closedby={dialogs.shown?.closedby ?? 'any'}
	onclose={() => dialogs.dismiss()}
	oncancel={keep}
>
	{#if dialogs.shown}
		<h2 id='question' class='title'>{dialogs.shown.title}</h2>
		{#if dialogs.shown.body !== undefined}
			<p class='body'>{dialogs.shown.body}</p>
		{/if}
		<div class='actions'>
			{#if dialogs.shown.cancel !== undefined}
				<Button onclick={() => dialogs.dismiss()}>{
					dialogs.shown.cancel
				}</Button>
			{/if}
			{#each dialogs.shown.options as option, index (index)}
				<Button
					variant={option.danger ? 'danger' : 'primary'}
					onclick={() => dialogs.choose(index)}
				>
					{option.label}
				</Button>
			{/each}
		</div>
	{/if}
</dialog>

<style>
	.dialog {
		inset: 0;
		margin: auto;
		width: min(28rem, calc(100vw - 2rem));
		max-height: calc(100vh - 2rem);
		overflow-y: auto;
		padding: 24px;
		border: 1px solid var(--line);
		border-radius: var(--r-md);
		background: var(--surface);
		color: var(--ink);
		box-shadow: var(--shadow);
		font-size: 14px;
	}
	.dialog:modal {
		overscroll-behavior: contain;
	}
	.dialog::backdrop {
		background: rgb(0 0 0 / 55%);
		overflow: hidden;
		overscroll-behavior: contain;
	}
	.dialog[open] {
		animation: arrive 200ms ease-out;
	}
	.title {
		margin: 0 0 8px;
		font-family: var(--font-display);
		font-size: 18px;
		font-weight: 500;
		line-height: 1.3;
		letter-spacing: -0.01em;
		text-wrap: balance;
	}
	.body {
		margin: 0 0 24px;
		color: var(--ink-dim);
		line-height: 1.6;
		text-wrap: pretty;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 8px;
	}
	@keyframes arrive {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.dialog[open] {
			animation: none;
		}
	}
</style>
