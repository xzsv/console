<script lang='ts'>
	// A page that reads the parts with no provider above it: the wiring is wrong, and the kit says so.
	import { useParts } from '../src/parts.svelte.ts'

	useParts()
</script>

<p>Never drawn: the line above throws first.</p>
