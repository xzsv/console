<script lang='ts'>
	// Seven fields over one form the page keeps by hand (`provideForm` from the kit's barrel): the
	// form stands refused or not, it counts its refusals (unless `counting` says it does not), and
	// its reasons may change while the person types (a live check's). One field brings its own list
	// (`own`), one belongs to a row of a list, which `move` shifts while the field lives, and one
	// arrives late (`arrive`), under whatever stands then. The form's side is local state, so a
	// test drives it through the exported functions.
	import {
		NumberField,
		provideForm,
		provideWords,
		SelectField,
		TextField,
	} from '../src/index.ts'
	import type { Choice, Issue, Words } from '../src/index.ts'

	let { words, own = undefined, counting = true }: {
		words: Words
		own?: readonly Issue[] | undefined
		counting?: boolean | undefined
	} = $props()

	// svelte-ignore state_referenced_locally -- the words object never changes identity
	provideWords(words)

	let reasons = $state<readonly Issue[]>([])
	let refused = $state(false)
	let refusals = $state(0)
	provideForm({
		get issues() {
			return reasons
		},
		get submitted() {
			return refused
		},
		get refusals() {
			return counting ? refusals : undefined
		},
	})

	let title = $state('')
	let note = $state('')
	let position = $state<number | undefined>(undefined)
	let kind = $state<string | null>('fox')
	const kinds: Choice<string>[] = [
		{ value: 'fox', label: 'Fox' },
		{ value: 'owl', label: 'Owl' },
	]

	/** The row of a list moved to another place: the field follows its name and its id. */
	let place = $state(0)
	const lineName = $derived(['lines', place, 'text'])

	export function share(next: readonly Issue[]): void {
		reasons = next
	}

	/** A save the daemon refused: the form stands refused, and counts it. */
	export function refuse(next: readonly Issue[]): void {
		reasons = [...next]
		refused = true
		refusals++
	}

	/** The reasons changed with no save: what a live check found while the person typed. */
	export function stir(next: readonly Issue[]): void {
		reasons = [...next]
	}

	/** A save that landed: the form no longer stands refused. */
	export function concede(): void {
		reasons = []
		refused = false
	}

	export function move(to: number): void {
		place = to
	}

	let late = $state(false)

	/** Mounts a last field, under whatever stands now. */
	export function arrive(): void {
		late = true
	}

	export function setKind(next: string | null): void {
		kind = next
	}

	export function values(): {
		title: string
		note: string
		position: number | undefined
		kind: string | null
	} {
		return { title, note, position, kind }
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
	id='note'
	label='Note'
	name={['note']}
	bind:value={note}
	multiline
/>
<TextField
	id={`line-${place}`}
	label='Line'
	name={lineName}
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
{#if late}
	<TextField
		id='late'
		label='Late'
		name={['late']}
		bind:value={note}
	/>
{/if}
<button id='away'>away</button>
