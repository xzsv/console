<script lang='ts'>
	// The form context seen through the kit: `provideForm` hands one source out, and every field
	// of the page reads it. `provide` decides once, at mount, whether there is a form above; the
	// form's side is local state, so a test drives it through the exported functions. `read()`
	// answers what `useForm()` — the way a field reads the context — heard at mount.
	import {
		Field,
		fieldControl,
		provideForm,
		provideWords,
		useForm,
	} from '../src/index.ts'
	import type { Issue, IssueSource, Words } from '../src/index.ts'

	let { words, provide = true }: {
		words: Words
		provide?: boolean | undefined
	} = $props()

	// svelte-ignore state_referenced_locally -- the words object never changes identity
	provideWords(words)

	let reasons = $state<readonly Issue[]>([])
	let refused = $state(false)
	let refusals = $state(0)
	const source: IssueSource = {
		get issues() {
			return reasons
		},
		get submitted() {
			return refused
		},
		get refusals() {
			return refusals
		},
	}

	// svelte-ignore state_referenced_locally -- a page decides once, at mount, what stands above
	if (provide) provideForm(source)

	// The form around this page, read the way a field reads it: the context lives only inside the
	// component, so the page has to catch it here.
	const around: IssueSource | undefined = useForm()

	// A field that brings its own reasons: with no form above, they are still its own.
	let own = $state<readonly Issue[]>([])

	/** A save the daemon refused. */
	export function refuse(next: readonly Issue[]): void {
		reasons = [...next]
		refused = true
		refusals++
	}

	/** A save that landed: the form no longer stands refused. */
	export function concede(): void {
		reasons = []
		refused = false
	}

	export function setOwn(next: readonly Issue[]): void {
		own = next
	}

	export function read(): IssueSource | undefined {
		return around
	}
</script>

<Field id='mid' label='Mid' name={['mid']}>
	{#snippet children(field)}
		<input id={field.id} {@attach fieldControl(field)} />
	{/snippet}
</Field>

<Field id='other' label='Other' name={['other']}>
	{#snippet children(field)}
		<input id={field.id} {@attach fieldControl(field)} />
	{/snippet}
</Field>

<Field id='own' label='Own' name={['own']} issues={own}>
	{#snippet children(field)}
		<input id={field.id} {@attach fieldControl(field)} />
	{/snippet}
</Field>
