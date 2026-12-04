// Written by hand: an app reads this component through this file, never through its `.svelte` source.
// This one is the class form svelte2tsx emits, not the `Component` interface of the other files,
// because it is generic: a `Component` is read with its constraint (`T` becomes `string | number
// | null`, so anything binds to it), while a class is instantiated at the call, where the choices
// are in view, so a number bound to a select of strings is still an error.
import type { SvelteComponentTyped } from 'svelte'
import type { SelectFieldProps } from './props.ts'

export default class SelectField<T extends string | number | null> extends SvelteComponentTyped<
	SelectFieldProps<T>,
	object,
	object
> {}
