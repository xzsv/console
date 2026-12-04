<script lang='ts'>
	import type { Confirm } from '@xzsv/dialog'
	import type { Toaster } from '@xzsv/notify'
	import { Dialogs } from '../src/index.ts'

	let { dialogs, toaster }: { dialogs: Confirm; toaster: Toaster } = $props()
</script>

<Dialogs {dialogs} {toaster} />
