<script lang='ts'>
	// A whole number from one upwards: the position of a row among its siblings.
	import { fieldControl } from '@xzsv/field'
	import Field from './Field.svelte'
	import type { NumberFieldProps } from './props.ts'

	let { id, label, name, value = $bindable(undefined), issues, hint }:
		NumberFieldProps = $props()

	const shown = $derived(value === undefined ? '' : String(value))

	function set(event: Event & { currentTarget: HTMLInputElement }): void {
		const next = event.currentTarget.valueAsNumber
		value = Number.isNaN(next) ? undefined : next
	}
</script>

<Field {id} {label} {name} {issues} {hint}>
	{#snippet children(field)}
		<input
			{id}
			class='control number'
			type='number'
			min='1'
			step='1'
			value={shown}
			oninput={set}
			{@attach fieldControl(field)}
		/>
	{/snippet}
</Field>
