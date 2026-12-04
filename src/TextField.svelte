<script lang='ts'>
	// One line of text, or a paragraph that grows with what is typed. `mono` is for ids and code.
	import Field from './Field.svelte'
	import type { TextFieldProps } from './props.ts'

	let {
		id,
		label,
		name,
		value = $bindable(''),
		issues,
		hint,
		optional,
		placeholder,
		multiline = false,
		mono = false,
		lang,
		maxLength,
		spellcheck,
	}: TextFieldProps = $props()
</script>

<Field {id} {label} {name} {issues} {hint} {optional}>
	{#snippet children({ invalid, describedBy, touch })}
		{#if multiline}
			<textarea
				{id}
				class='control'
				class:mono
				bind:value
				{placeholder}
				{lang}
				maxlength={maxLength}
				{spellcheck}
				rows='3'
				aria-invalid={invalid}
				aria-describedby={describedBy}
				onblur={touch}
			></textarea>
		{:else}
			<input
				{id}
				class='control'
				class:mono
				type='text'
				bind:value
				{placeholder}
				{lang}
				maxlength={maxLength}
				{spellcheck}
				aria-invalid={invalid}
				aria-describedby={describedBy}
				onblur={touch}
			/>
		{/if}
	{/snippet}
</Field>
