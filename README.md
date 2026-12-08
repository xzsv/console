# @xzsv/console

The console kit of the suite: the pieces every console shares, moved out of
the app that grew them first. Nine components (Button, Field with its
TextField, NumberField and SelectField, Filter, Dialogs, Notice, Skeleton),
the four questions a console asks, the three words the kit itself shows, and
the engine behind the pages (the calls, the session, the texts, the editor),
which holds no word of the app.

The boundary this package defends: **the kit owns structure and timing, the
app owns words and data.** A field does not know what "optional" says; the
toaster hold while a question waits is wiring, not words. Whatever the kit
renders in human language arrives through one context the app provides.

## Use it

```bash
bun add @xzsv/console
```

Consuming the package through a `file:` link or a workspace? Keep one
instance of Svelte: add `'svelte'` and `'@xzsv/console'` to
`resolve.dedupe` in the Vite config, the way the other `@xzsv` packages
ask for.

The barrel names every component, so importing it compiles them all and
starts Svelte's client runtime. A plain module of the app, one that runs
where no DOM exists (a rune module under `bun test`, a worker), imports
the logic alone through a subpath instead: `@xzsv/console/questions`,
`@xzsv/console/words`, `@xzsv/console/choice`, and the nine doors of the
engine below. None of these touches a component. UI files keep the barrel.

Above any page that renders a field, a select or a skeleton, give the kit
its words once:

```svelte
<script lang='ts'>
	import { provideWords } from '@xzsv/console'

	provideWords({
		optional: () => text.t('common.optional'),
		none: () => text.t('common.none'),
		loading: () => text.t('common.loading'),
	})
</script>
```

Each is read when the word is shown, so the page follows the app's language
as that changes. A page that shows one of the three words with no provider
above it throws instead of rendering English by accident:

```
console words are missing: provideWords() them above this page
```

## A form and its reasons

A form shares the reasons a save was refused once, and every field of the
form asks for its own:

```svelte
<script lang='ts'>
	import {
		Field,
		provideIssues,
		publishSubmitted,
		TextField,
	} from '@xzsv/console'
	import type { Issue } from '@xzsv/console'

	let { save } = $props()
	provideIssues(() => save.issues)
	publishSubmitted(() => save.refused)

	let title = $state('')
</script>

<TextField
	id='title'
	label='Title'
	name={['texts', 'en', 'title']}
	bind:value={title}
	optional
	hint='A few words'
/>
```

- A field is quiet until its control is left once, or a save is refused;
  then it names its reasons in a list tied to the control with
  `aria-describedby` and `aria-invalid`.
- `name` is the field's path, the same words the daemon writes (`path.map(String)`):
  a field claims the reasons whose path is its name, one word at a time,
  whether either side wrote a place as text.
- A field with an `issues` prop shows those instead of the form's.
- The engine behind `Field` (`@xzsv/field`) stays in charge of when a field
  speaks; this kit decides what a field of a console looks like. Bring your
  own control through the `children` snippet, which receives the `hand`:
  `{ invalid, describedBy, touch() }`.

`TextField`, `NumberField` and `SelectField` are the ready-made controls.
The select takes `choices` and an optional `none` value rendered as the
first option, in the app's word; its type is pinned by its choices, so a
`number` cannot be bound to a select of words. `Filter` is a labelled group
of chips that say whether they are pressed, with counts beside their labels.

## The questions

Four questions with consequences, asked over a `Confirm` from
`@xzsv/dialog`. An `Ask` is `{ dialogs, t }` — the kit carries no words, so
every sentence is read from the app's text table at ask time:

```ts
import {
	type Ask,
	askConflict,
	askDelete,
	askForce,
	askLeave,
} from '@xzsv/console'

if (await askDelete(ask, 'Fox')) await removeFox()
```

| Question                       | Resolves                                                 |
| ------------------------------ | -------------------------------------------------------- |
| `askDelete(ask, name)`         | `true` on Delete, `undefined` otherwise                  |
| `askLeave(ask, name)`          | `true` on Leave, `undefined` otherwise                   |
| `askConflict(ask, name, time)` | `'reload'`, `'over'`, or `undefined` if already resolved |
| `askForce(ask, count)`         | `true` on force, `false` otherwise                       |

`askConflict` cannot be waved away (`closedby: 'none'`): a collided save
must be resolved. The keys an app needs are `dialog.delete.*`,
`dialog.leave.*`, `dialog.conflict.*`, `dialog.force.*` and
`common.delete`, `common.cancel`, `common.keep`; what to say about a
refused save afterwards (a toast) stays the app's own.

## The one dialog

`Dialogs` is the suite's dialog (`@xzsv/dialog`) in the console's clothes:
its buttons are this kit's `Button`, and its tokens name the console's
properties. It renders whichever question waits, over the app's own
`Confirm` and `Toaster`:

```svelte
<Dialogs {dialogs} {toaster} />
```

While a question is open the page is held (`toaster.hold()`), so toasts
that arrive behind a question wait their turn. The first button (the
reversible one) receives focus. What the dialog does on Escape, where its
focus goes and how it is announced is the package's, with the package's
tests.

## The engine behind the pages

Nine modules carry what the pages of a console do besides showing
anything. None renders, none holds a word of the app, and none touches
`window` while it is imported, so a test or a worker may load them.

| Door                    | Gives                                             |
| ----------------------- | ------------------------------------------------- |
| `@xzsv/console/api`     | `ApiFailure`, `createApi`                         |
| `@xzsv/console/session` | `createSession`                                   |
| `@xzsv/console/text`    | `createText`, `createTheme`, `translate`          |
| `@xzsv/console/editor`  | `createEditor`, `holdWhileDirty`, `createCatchUp` |
| `@xzsv/console/loader`  | `createLoader`                                    |
| `@xzsv/console/leaving` | `holdLeaving`, `leavingForm`                      |
| `@xzsv/console/ui`      | `createUi`                                        |
| `@xzsv/console/diff`    | `changes`                                         |
| `@xzsv/console/time`    | `dateTime`                                        |

What used to be a constant of the module is an argument of the app, and
the app keeps the values it always used, so a token, a language or a theme
that a browser already stores is still found:

```ts
const session = createSession<Meta>({
	storageKey: 'pi27:admin:token',
	base: apiUrl('/api/admin'),
})
const text = createText({ en, id }, {
	localeKey: 'pi27:locale',
	fallback: 'en',
})
const theme = createTheme({ key: 'pi27:theme' })
```

A session with a stored token asks `/meta` at start, and a 401 from any
call closes its gate and forgets the token. `ApiFailure` is one class:
take it through this door only, since an error of another copy answers
`instanceof` with false.

The editor's one worded call is handed back to the app. It takes the voice
of the app's parts:

```ts
type Voice = {
	readonly t: (key: string, vars?: Vars) => string
	readonly dialogs: Confirm
	readonly toaster: Toaster
	/** The language the reader chose, as `en` or `id`. */
	readonly locale: () => string
	/** Says why a write the daemon refused did not go through; the words are the app's. */
	readonly refused: (error: unknown) => void
}
```

`remove()` tells a refusal through `refused`, and how it is said stays the
app's. The editor is a form for the field engine too, so a page hands it
to `provideForm(editor)`: it tells its fields its `issues`, whether it was
`submitted`, and `refusals`, the count of refusals that landed with
reasons. That count moves the focus to the first refused control once per
refusal, and at no other time.

## Notice, Skeleton, Button

`Notice` says why there is nothing here and offers a way out; it claims to
be a status (`role='status'`) only when the tone is danger. `Skeleton`
says it is busy in the app's word and draws bars in three shapes (`rows`,
`form`, `table`), honouring `prefers-reduced-motion`. `Button` is quiet
and medium unless told otherwise (`variant`: primary, quiet, danger;
`size`: sm, md), defaults to `type='button'`, and takes the app's class
beside its own.

## Styling contract

The kit's components carry scoped styles with plain class names (`field`,
`chip`, `notice`, `skeleton`) and theme through the app's custom
properties — the console stylesheet of the app defines them
(`--font-display`, `--ink-dim`, the accent and danger pairs). The look of
the classes the kit only names on its elements — `button`, `control`,
`visually-hidden` — ships with the kit as `@xzsv/console/console.css`;
import it once, beside the app's own styles, and the app's own markup may
wear the same classes. The kit brings no reset.

`Dialogs` is the exception, and has no markup of its own: its
`console-dialog` class sits on the suite's dialog and names that dialog's
tokens (`--xz-dialog-line`, `-radius`, `-surface`, `-ink`, `-shadow`,
`-title-font`, `-body-ink`) with the app's properties. The padding, the
sizes and the backdrop are the dialog's own.

## What the browser needs

A modal `<dialog>` for the questions, focus for the dialog's first button,
and `prefers-reduced-motion` for the skeleton and the dialog. Everything
else is plain HTML the browser has had for years: labels tied to controls,
`aria-pressed` chips, lists of reasons.

## Out of scope

The app's own words and texts (the kit holds three, given through a
context), toasts (`@xzsv/notify`) and their failure wording, the dialog
engine (`@xzsv/dialog`), the field engine (`@xzsv/field`), layout and
tables, and anything that knows which console it is in.

## Source-shipping

The package is its source: `exports` points at `src/index.ts`, and the
app's bundler compiles it (`.svelte` files and runes included). Svelte
5.29 or newer is needed; the words context is `setContext`/`getContext`
under a symbol, not `createContext` (which asks for 5.40).

The sources import with the `.ts` extension, as every package of the
suite: an app that type-checks sets `allowImportingTsExtensions` (with
`noEmit`) and builds with something that honours it (Vite or Bun). Each
component's props are known to that checker through its `X.svelte.d.ts`,
which reads them from `src/props.ts`; `SelectField` declares a generic
component, the one shape the checker keeps precise per call.

## Develop

```bash
bun install
bun run check
bun run test
```

`bun run test` also proves the `.d.ts` files: it type-checks a scratch app
with svelte-check-native, where a right page passes clean, a wrong page
fails on each wrong call, and the generic select pins its type per call.

## What a real browser showed

pi27 and ap27 ride on this kit since 4 December 2026. Their consoles were
walked in a real browser before and after the flip, on two lanes built from
the two commits: 27 pages and states of pi27, the same word for word and the
same pixels outside ids, times and the build's name; eleven pages of ap27,
with a refused save and its question. What `bun test` cannot see is the read
direction of a select (happy-dom matches `:checked` on inputs only); a
browser saw it on both apps, for a string, for None and for a number. The
record is in `changelog/2026.md`.

On 5 December 2026 the console's dialog became `@xzsv/dialog`'s `Dialog` in
the console's tokens. The same walk, on two lanes of one pi27 commit (the
suite as it was, and as it is), showed the 27 pages the same word for word
once the dialog's own hooks are mapped, and the same pixels outside the texts
that differ by design; the open question is the same to the pixel. The
dialog's own look, for a page that names no token of the console, was put on
a page of its own with its old styles and with its new ones: no pixel differs
by three levels, and only the edges of the body's words differ by one or two
(its dimming is a colour now, not an opacity).
