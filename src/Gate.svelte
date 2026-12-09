<script lang='ts'>
	// The door. No page renders before the daemon has accepted this lane's token, and each way
	// of being kept out says what to do about it. The lane and the program that makes a token are
	// the app's, read from the parts.
	import Button from './Button.svelte'
	import { useParts } from './parts.svelte.ts'

	const { session, text, lane, program } = useParts()
	let token = $state('')
	let shown = $state(false)

	const refused = $derived(session.gate === 'refused')
	const waiting = $derived(session.gate === 'checking')

	async function enter(event: SubmitEvent): Promise<void> {
		event.preventDefault()
		await session.enter(token)
		if (session.gate === 'open') token = ''
	}
</script>

<main class='gate'>
	<form class='card' novalidate onsubmit={enter}>
		<p class='eyebrow'>{lane}</p>
		<h1>{text.t('gate.title')}</h1>
		{#if waiting}
			<p class='state' role='status'>{text.t('gate.checking')}</p>
		{:else if session.gate === 'offline'}
			<p class='state' role='status'>{text.t('gate.offline')}</p>
			{#if session.failure !== null}
				<p class='reason mono'>{session.failure.message}</p>
			{/if}
			<Button variant='primary' onclick={() => void session.check()}>{text.t('common.retry')}</Button>
		{:else}
			{#if session.gate === 'disabled'}
				<p class='state'>{text.t('gate.disabled')}</p>
				<p class='command mono'>{program} token --lane {lane}</p>
				<p class='state'>{text.t('gate.then')}</p>
			{/if}
			<label for='token'>{text.t('gate.token')}</label>
			<div class='row'>
				<input
					id='token'
					class='control mono'
					type={shown ? 'text' : 'password'}
					bind:value={token}
					autocomplete='off'
					autocapitalize='off'
					spellcheck='false'
					aria-invalid={refused}
					aria-describedby={refused ? 'token-error token-note' : 'token-note'}
				/>
				<Button onclick={() => (shown = !shown)} aria-pressed={shown}>
					{text.t(shown ? 'gate.hide' : 'gate.show')}
				</Button>
			</div>
			{#if refused}
				<p id='token-error' class='state error' role='alert'>{text.t('gate.refused')}</p>
			{/if}
			<p id='token-note' class='state'>{text.t('gate.hint')}</p>
			<Button variant='primary' type='submit' disabled={waiting || token.trim() === ''}>
				{text.t('gate.enter')}
			</Button>
		{/if}
	</form>
</main>

<style>
	.gate {
		display: grid;
		place-items: center;
		height: 100dvh;
		padding: 16px;
	}
	.card {
		display: grid;
		gap: 12px;
		width: min(26rem, 100%);
		padding: 24px;
		border: 1px solid var(--line);
		border-radius: var(--r-md);
		background: var(--surface);
	}
	h1 {
		margin: 0 0 4px;
		font-family: var(--font-display);
		font-size: 24px;
		font-weight: 500;
		line-height: 1.2;
		letter-spacing: -0.02em;
	}
	.state {
		margin: 0;
		font-size: 14px;
		line-height: 1.6;
		color: var(--ink-dim);
	}
	.error {
		font-weight: 500;
		color: var(--danger);
	}
	.reason {
		margin: 0;
		font-size: 12px;
		word-break: break-word;
		color: var(--ink-muted);
	}
	.command {
		margin: 0;
		padding: 8px 12px;
		border: 1px solid var(--line);
		border-radius: var(--r-sm);
		background: var(--raised);
		color: var(--accent-hover);
		user-select: all;
	}
	label {
		margin-top: 4px;
		font-size: 13px;
		font-weight: 500;
		color: var(--ink-dim);
	}
	.row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 8px;
	}
</style>
