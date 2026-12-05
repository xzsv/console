/**
 * The console kit for Svelte 5 apps: the one button, fields that say what is wrong with them
 * once they were left or a save was refused, the filter chips, the questions a console asks
 * and the dialog that asks them, the notice and the skeleton. The words it shows come from the
 * app (`provideWords`); the reasons a field shows come from the app's save (`provideForm`, which
 * is `@xzsv/field`'s, handed on).
 *
 * ```svelte
 * <script lang='ts'>
 * 	import { provideForm, TextField } from '@xzsv/console'
 * 	// `editor` has `issues` and `submitted`: it is a form for every field below.
 * 	provideForm(editor)
 * </script>
 *
 * <TextField id='title' label='Title' name={['texts', 'en', 'title']} bind:value={title} optional />
 * ```
 */
export { fieldControl, provideForm, useForm } from '@xzsv/field'
export type { FieldState, Issue, IssueSource } from '@xzsv/field'
export { default as Button } from './Button.svelte'
export type { Choice } from './choice.ts'
export { default as Dialogs } from './Dialogs.svelte'
export { default as Field } from './Field.svelte'
export { default as Filter } from './Filter.svelte'
export { default as Notice } from './Notice.svelte'
export { default as NumberField } from './NumberField.svelte'
export type {
	ButtonProps,
	DialogsProps,
	FieldProps,
	FilterOption,
	FilterProps,
	NoticeProps,
	NumberFieldProps,
	SelectFieldProps,
	SkeletonProps,
	TextFieldProps,
} from './props.ts'
export { askConflict, askDelete, askForce, askLeave } from './questions.ts'
export type { Ask, Vars } from './questions.ts'
export { default as SelectField } from './SelectField.svelte'
export { default as Skeleton } from './Skeleton.svelte'
export { default as TextField } from './TextField.svelte'
export { provideWords, useWords } from './words.svelte.ts'
export type { Words } from './words.svelte.ts'
