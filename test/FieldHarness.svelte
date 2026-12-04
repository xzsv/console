<script lang='ts'>
	// Three fields over one form: the shared list of reasons comes from the context, a refused save
	// is published the same way, and one field brings its own list. The form's side is local state,
	// so a test drives it through `share()` and `refuse()`.
	import {
		NumberField,
		provideIssues,
		provideWords,
		publishSubmitted,
		SelectField,
		TextField,
	} from '../src/index.ts'
	import type { Choice, Issue, Words } from '../src/index.ts'

	let { words, own = undefined }: {
		words: Words
		own?: readonly Issue[] | undefined
	} = $props()

	// svelte-ignore state_referenced_locally -- the words object never changes identity
	provideWords(words)

	let reasons = $state<readonly Issue[]>([])
	let refused = $state(false)
	provideIssues(() => reasons)
	publishSubmitted(() => refused)

	let title = $state('')
	let position = $state<number | undefined>(undefined)
	let kind = $state<string | null>('fox')
	const kinds: Choice<string>[] = [
		{ value: 'fox', label: 'Fox' },
		{ value: 'owl', label: 'Owl' },
	]

	export function share(next: readonly Issue[]): void {
		reasons = next
	}

	export function refuse(next: boolean): void {
		refused = next
	}

	export function values(): {
		title: string
		position: number | undefined
		kind: string | null
	} {
		return { title, position, kind }
	}
</script>

<TextField
	id='title'
	label='Title'
	name={['texts', 'en', 'title']}
	bind:value={title}
	optional
	hint='A few words'
/>
<TextField
	id='sibling'
	label='Sibling'
	name={['texts', 'id', 'title']}
	bind:value={title}
/>
<TextField
	id='own'
	label='Own'
	name={['own']}
	bind:value={title}
	issues={own}
/>
<NumberField
	id='position'
	label='Position'
	name={['position']}
	bind:value={position}
/>
<TextField
	id='line'
	label='Line'
	name={['lines', 0, 'text']}
	bind:value={title}
/>
<SelectField
	id='kind'
	label='Kind'
	name={['kind']}
	choices={kinds}
	none={null}
	bind:value={kind}
/>
