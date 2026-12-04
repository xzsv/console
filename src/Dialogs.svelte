<script lang='ts'>
	// Every question the console asks is the suite's one dialog (`@xzsv/dialog`), dressed as the
	// console's: its buttons are the console's Button, and its tokens are named in the style
	// below. Escape and the backdrop count as "neither" unless the question has to be resolved.
	// While a question is open the page is held: toasts that arrive behind it wait their turn.
	import { Dialog } from '@xzsv/dialog'
	import Button from './Button.svelte'
	import type { DialogsProps } from './props.ts'

	let { dialogs, toaster }: DialogsProps = $props()
</script>

<Dialog {dialogs} class='console-dialog' whileOpen={() => toaster.hold()}>
	{#snippet button(choice)}
		<Button variant={choice.variant} onclick={choice.choose}>{
			choice.label
		}</Button>
	{/snippet}
</Dialog>

<style>
	/* The console's look of the dialog, and nothing else: each token names a property the app's
	   console stylesheet defines. The padding, the sizes and the backdrop are the dialog's own. */
	:global(.console-dialog) {
		--xz-dialog-line: var(--line);
		--xz-dialog-radius: var(--r-md);
		--xz-dialog-surface: var(--surface);
		--xz-dialog-ink: var(--ink);
		--xz-dialog-shadow: var(--shadow);
		--xz-dialog-title-font: var(--font-display);
		--xz-dialog-body-ink: var(--ink-dim);
	}
</style>
