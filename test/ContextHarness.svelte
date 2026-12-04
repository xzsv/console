<script lang='ts'>
	// The two contexts of a form, read where a field would read them. A form may share its reasons
	// (`share`), publish a refused save (`publish`), both or neither. The form's side is local
	// state; what the two contexts return is kept by an effect, which reads them the way a field
	// does, since a context is only reachable inside the component.
	import {
		fieldIssues,
		provideIssues,
		publishSubmitted,
		submitted,
	} from '../src/index.ts'
	import type { Issue } from '../src/index.ts'

	let { share = true, publish = true }: { share?: boolean; publish?: boolean } =
		$props()

	let reasons = $state<readonly Issue[]>([])
	let refused = $state(false)

	// svelte-ignore state_referenced_locally -- a form decides once, at mount, what it shares
	if (share) provideIssues(() => reasons)
	// svelte-ignore state_referenced_locally -- a form decides once, at mount, what it publishes
	if (publish) publishSubmitted(() => refused)

	let seen = $state<{ issues: readonly Issue[]; submitted: boolean }>({
		issues: [],
		submitted: false,
	})
	$effect(() => {
		seen = { issues: fieldIssues(), submitted: submitted() }
	})

	export function shareNext(next: readonly Issue[]): void {
		reasons = next
	}

	export function refuseNext(next: boolean): void {
		refused = next
	}

	export function read(): { issues: readonly Issue[]; submitted: boolean } {
		return seen
	}
</script>
