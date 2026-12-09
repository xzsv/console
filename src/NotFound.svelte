<script lang='ts'>
	// An address the console does not have, with the way back: home, the first of the app's sections.
	import Notice from './Notice.svelte'
	import { useParts } from './parts.svelte.ts'

	const { text, router, base, sections } = useParts()
	const home = `${base}${sections[0].to}`
	// The way back is never marked as the page itself: this page shows only where no route answers,
	// so its address is never home's.
	// The address bar carries the base; the reader is shown the part after it.
	const path = $derived(router.route.pathname.slice(base.length) || '/')
</script>

<div class='lost'>
	<Notice title={text.t('notFound.title')} body={text.t('notFound.body', { path })}>
		{#snippet children()}
			<a href={home} class='button quiet md' data-preload=''>{text.t('notFound.back')}</a>
		{/snippet}
	</Notice>
</div>

<style>
	.lost {
		display: grid;
		place-items: center;
		height: 100%;
		padding: 16px;
	}
</style>
