<script lang='ts'>
	// Button, Filter, Notice and Skeleton under one provider of words. The tone and the shape are
	// local state, so a test drives them through `setTone()` and `setShape()`.
	import {
		Button,
		Filter,
		Notice,
		provideWords,
		Skeleton,
	} from '../src/index.ts'
	import type { Words } from '../src/index.ts'

	let { words }: { words: Words } = $props()

	// svelte-ignore state_referenced_locally -- the words object never changes identity
	provideWords(words)

	let shape = $state<'rows' | 'form' | 'table' | 'none'>('rows')
	let tone = $state<'empty' | 'danger'>('empty')
	let status = $state('all')
	let clicks = $state(0)

	export function setShape(next: 'rows' | 'form' | 'table' | 'none'): void {
		shape = next
	}

	export function setTone(next: 'empty' | 'danger'): void {
		tone = next
	}

	export function read(): { status: string; clicks: number } {
		return { status, clicks }
	}

	export function choose(key: string): void {
		status = key
	}
</script>

<Button class='extra' onclick={() => (clicks += 1)}>Go</Button>
<Button variant='primary' size='sm' disabled>Save</Button>
<Button type='submit'>Send</Button>
<Filter
	label='Status'
	options={[
		{ key: 'all', label: 'All', count: 3 },
		{ key: 'open', label: 'Open', count: 1 },
	]}
	bind:value={status}
/>
<Notice title='Nothing here' body='Why not' tone={tone}>
	<Button>Retry</Button>
</Notice>
{#if shape !== 'none'}
	<Skeleton {shape} rows={3} />
{/if}
