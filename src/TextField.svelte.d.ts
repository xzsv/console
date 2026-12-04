// Written by hand: an app reads this component through this file, never through its `.svelte` source.
import type { Component } from 'svelte'
import type { TextFieldProps } from './props.ts'

declare const TextField: Component<TextFieldProps, object, 'value'>

export default TextField
