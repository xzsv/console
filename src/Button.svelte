<script lang='ts'>
	// The one button. `primary` is reserved for the single solid action of a view, `danger` for a
	// delete or an overwrite; everything else is `quiet`.
	import type { ButtonProps } from './props.ts'

	let {
		variant = 'quiet',
		size = 'md',
		children,
		class: className = '',
		type = 'button',
		...rest
	}: ButtonProps = $props()
</script>

<button {type} class={`button ${variant} ${size} ${className}`} {...rest}>
	{@render children()}
</button>
