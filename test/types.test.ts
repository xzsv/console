import { describe, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

// The hand-written .d.ts files, proven the way an app meets them: a scratch project that points
// `@xzsv/console` at this kit and type-checks three pages with svelte-check-native. The right
// page passes clean; the wrong page fails on each of its three wrong calls; the generic select
// pins its type per call, so a `number` cannot slip into a select of words. A `.svelte` reached
// through the package root resolves to `X.svelte.d.ts`, which is the whole point of those files.

const kit = resolve(import.meta.dir, '..')
const bin = join(kit, 'node_modules', '.bin', 'svelte-check-native')

const GOOD = `<script lang="ts">
	import { Button, Dialogs, Field, Filter, Notice, NumberField, SelectField, Skeleton, TextField, provideWords } from '@xzsv/console'
	import { createConfirm } from '@xzsv/dialog'
	import { createToasts } from '@xzsv/notify'

	provideWords({ optional: () => 'opsional', none: () => 'tidak ada', loading: () => 'memuat' })
	const dialogs = createConfirm()
	const toaster = createToasts()
	let title = $state('')
	let count = $state(0)
	let mode = $state<'fast' | 'slow'>('fast')
	let chosen = $state('all')
</script>

<Dialogs {dialogs} {toaster} />
<TextField id="title" label="Title" name={['texts', 'en', 'title']} bind:value={title} optional hint="A few words" />
<NumberField id="count" label="Count" name={['count']} bind:value={count} />
<SelectField id="mode" label="Mode" name={['mode']} choices={[{ value: 'fast', label: 'Fast' }, { value: 'slow', label: 'Slow' }]} bind:value={mode} />
<Filter label="Status" options={[{ key: 'all', label: 'All', count: 3 }]} bind:value={chosen} />
<Skeleton shape="form" rows={4} />
<Notice title="Nothing" body="Yet" tone="danger" />
<Field id="name" label="Name" name={['name']}>
	{#snippet children(hand)}
		<input id="name" bind:value={title} aria-invalid={hand.invalid} aria-describedby={hand.describedBy} onblur={hand.touch} />
	{/snippet}
</Field>
<Button variant="primary" size="sm" type="submit" onclick={() => (title = '')}>Save</Button>
`

// The three wrong calls sit on lines 7, 8 and 9; the test expects a finding on each.
const BAD = `<script lang="ts">
	import { Button, SelectField, TextField } from '@xzsv/console'

	let count = $state(0)
</script>

<Button variant="huge">Save</Button>
<TextField id="t" label="T" name={['t']} bind:value={count} />
<SelectField id="s" label="S" name={['s']} choices={[{ value: 'fox', label: 'Fox' }]} bind:value={count} />
`

// The four wrong calls sit on lines 9 to 12; line 13, a `string | null` select with a none
// choice, is right and must pass.
const GEN = `<script lang="ts">
	import { SelectField } from '@xzsv/console'

	let word = $state('')
	let count = $state(0)
	let guide = $state<string | null>(null)
</script>

<SelectField id="a" label="A" name={['a']} choices={[{ value: 'fox', label: 'Fox' }]} bind:value={count} />
<SelectField id="b" label="B" name={['b']} choices={[{ value: 1, label: 'One' }]} bind:value={word} />
<SelectField id="c" label="C" name={['c']} choices={[{ value: 'fox', label: 'Fox' }]} bind:value={word} bogus />
<SelectField id="d" label="D" name={['d']} choices={[{ value: 1, label: 'One' }]} bind:value={count} bogus />
<SelectField id="e" label="E" name={['e']} choices={[{ value: 'fox', label: 'Fox' }]} none={null} bind:value={guide} />
`

// The chrome is read through its own door. An app gives the parts once, with a `Meta` of its own
// that says more than the chrome reads, and reads them back at either width.
const FRAME_PARTS = `import type { Parts } from '@xzsv/console/parts'
import { createSession } from '@xzsv/console/session'
import { createText, createTheme } from '@xzsv/console/text'
import { createUi } from '@xzsv/console/ui'
import { createConfirm } from '@xzsv/dialog'
import { createToasts } from '@xzsv/notify'
import { createVersions } from '@xzsv/versions'

export type Meta = { lane: string; version: string; build: null; places: string[] }

export const parts: Parts<Meta, 'en'> = {
	router: { route: { pathname: '/admin/' } },
	text: createText({ en: { 'nav.home': 'Home' } }, { localeKey: 'console:locale', fallback: 'en' }),
	session: createSession<Meta>({ storageKey: 'console:token', base: '/api/admin' }),
	dialogs: createConfirm(),
	toaster: createToasts(),
	ui: createUi(),
	theme: createTheme({ key: 'console:theme' }),
	versions: createVersions(),
	lane: 'dev',
	base: '/admin',
	brand: { name: 'TEST', eyebrow: 'console' },
	program: 'pi27',
	languages: ['en'],
	sections: [{ key: 'nav.home', to: '/' }],
}
`

const FRAME = `<script lang="ts">
	import { Button } from '@xzsv/console'
	import { provideParts, useParts } from '@xzsv/console/parts'
	import { Gate, NotFound, Shell } from '@xzsv/console/shell'
	import { type Meta, parts } from './parts'

	provideParts(parts)
	const narrow = useParts<Meta, 'en'>()
</script>

<Shell>
	<Gate />
	<NotFound />
	<Button onclick={() => narrow.session.meta?.places.length}>Places</Button>
</Shell>
`

// The six wrong calls sit on lines 6 to 9 and 12 to 13: a bar with no home, a lane that does
// not exist, a brand that is not one, a language the texts do not speak, a shell with no page,
// and a prop the gate never takes.
const FRAME_BAD = `<script lang="ts">
	import { provideParts, type Parts } from '@xzsv/console/parts'
	import { Gate, Shell } from '@xzsv/console/shell'
	import { type Meta, parts } from './parts'

	provideParts({ ...parts, sections: [] })
	provideParts({ ...parts, lane: 'staging' })
	provideParts({ ...parts, brand: 'TEST' })
	provideParts({ ...parts, languages: ['nl'] } satisfies Parts<Meta, 'en'>)
</script>

<Shell />
<Gate bogus />
`

const TSCONFIG = JSON.stringify(
	{
		compilerOptions: {
			target: 'ES2022',
			lib: ['ES2022', 'ESNext', 'DOM', 'DOM.Iterable'],
			module: 'ESNext',
			moduleResolution: 'bundler',
			strict: true,
			exactOptionalPropertyTypes: true,
			noUncheckedIndexedAccess: true,
			noEmit: true,
			skipLibCheck: true,
			isolatedModules: true,
			verbatimModuleSyntax: true,
			allowImportingTsExtensions: true,
			types: ['svelte'],
		},
		include: ['*.svelte', '*.ts'],
	},
	null,
	'\t',
)

type Finding = { file: string; line: number; message: string }

/** One row of the checker's machine output per finding. */
function findings(dir: string): Finding[] {
	const run = Bun.spawnSync([
		process.execPath,
		bin,
		'--workspace',
		dir,
		'--tsconfig',
		join(dir, 'tsconfig.json'),
		'--output',
		'machine',
	], { cwd: kit })
	const found: Finding[] = []
	for (const row of run.stdout.toString().split('\n')) {
		const head = /^(?:\d+ )?(?:ERROR|WARNING) "([^"]+)" (\d+):\d+ /.exec(row)
		if (head === null) continue
		const message = row.slice(head[0].length).replace(/"$/, '').replaceAll('\\"', '"')
		found.push({ file: head[1]!, line: Number(head[2]), message })
	}
	return found
}

describe('the .d.ts files of the components', () => {
	test('keep an app honest: the right page passes, the wrong page fails on each wrong call', () => {
		const dir = mkdtempSync(join(tmpdir(), 'xzsv-console-types-'))
		try {
			mkdirSync(join(dir, 'node_modules', '@xzsv'), { recursive: true })
			for (const name of ['svelte', 'typescript']) {
				symlinkSync(join(kit, 'node_modules', name), join(dir, 'node_modules', name), 'dir')
			}
			// An app names the kit's companions in its own package.json, so the scratch has them too.
			for (const name of ['dialog', 'notify', 'versions']) {
				symlinkSync(join(kit, 'node_modules', '@xzsv', name), join(dir, 'node_modules', '@xzsv', name), 'dir')
			}
			symlinkSync(kit, join(dir, 'node_modules', '@xzsv', 'console'), 'dir')
			writeFileSync(join(dir, 'tsconfig.json'), TSCONFIG)
			writeFileSync(join(dir, 'Good.svelte'), GOOD)
			writeFileSync(join(dir, 'Bad.svelte'), BAD)
			writeFileSync(join(dir, 'Gen.svelte'), GEN)
			writeFileSync(join(dir, 'parts.ts'), FRAME_PARTS)
			writeFileSync(join(dir, 'Frame.svelte'), FRAME)
			writeFileSync(join(dir, 'FrameBad.svelte'), FRAME_BAD)

			const found = findings(dir)

			expect(found.filter((one) => one.file === 'Good.svelte')).toEqual([])

			const bad = found.filter((one) => one.file === 'Bad.svelte')
			expect(bad.map((one) => one.line).sort((a, b) => a - b)).toEqual([7, 8, 9])
			expect(bad.filter((one) => one.message.includes(`Type '"huge"' is not assignable`))).toHaveLength(1)
			// The text field rejects the count outright; the select pins its word down to the choice
			// itself, so a count cannot slip in even between the words.
			expect(bad.filter((one) => one.message.includes(`Type 'number' is not assignable to type 'string'`)))
				.toHaveLength(1)
			expect(bad.filter((one) => one.message.includes(`Type 'number' is not assignable to type '"fox"'`))).toHaveLength(
				1,
			)

			const gen = found.filter((one) => one.file === 'Gen.svelte')
			expect(gen.map((one) => one.line).sort((a, b) => a - b)).toEqual([9, 10, 11, 12])
			// A bind rejects the other kind even between the words of a single choice, and an unknown
			// prop is reported with the select's type at that very call.
			expect(gen.some((one) => one.message.includes(`Type 'number' is not assignable to type '"fox"'`))).toBe(true)
			expect(gen.some((one) => one.message.includes(`Type 'string' is not assignable to type '1'`))).toBe(true)
			expect(gen.some((one) => one.message.includes(`does not exist in type 'SelectFieldProps<string>'`))).toBe(true)
			expect(gen.some((one) => one.message.includes(`does not exist in type 'SelectFieldProps<number>'`))).toBe(true)

			// The chrome through its own door: a page that gives and reads the parts passes clean.
			expect(found.filter((one) => one.file === 'Frame.svelte' || one.file === 'parts.ts')).toEqual([])

			const frame = found.filter((one) => one.file === 'FrameBad.svelte')
			expect(frame.map((one) => one.line).sort((a, b) => a - b)).toEqual([6, 7, 8, 9, 12, 13])
			// The bar keeps a home, come what may: an empty list of sections is refused by the type.
			expect(frame.some((one) => one.message.includes(`Type '[]' is not assignable to type 'readonly [Section, ...Section[]]'`)))
				.toBe(true)
			expect(frame.some((one) => one.message.includes(`'"staging"' is not assignable to type 'Lane'`))).toBe(true)
			expect(frame.some((one) => one.message.includes(`is not assignable to type 'Brand'`))).toBe(true)
			expect(frame.some((one) => one.message.includes(`'ShellProps'`))).toBe(true)
			// The gate takes nothing, so anything given to it is refused.
			expect(frame.some((one) => one.message.includes(`Type 'true' is not assignable to type 'never'`))).toBe(true)
			// A language the texts do not speak is refused, so the bar cannot offer one the words
			// lack. The pin is what holds it: a bare call infers its own L and 'nl' slips through.
			expect(frame.some((one) => one.message.includes(`'"nl"' is not assignable to type '"en"'`))).toBe(true)
		} finally {
			rmSync(dir, { recursive: true, force: true })
		}
	})
})
