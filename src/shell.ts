// The chrome of a console, for an app that draws its own pages: the gate that keeps every page
// behind its lane's token, the shell around whatever page is open (where you are, which lane and
// build you are talking to, language and theme, and the way out), and the page for an address the
// console does not have. All three take everything from the parts (`provideParts()` in the app's
// root) and speak the app's words: `shell.*`, `gate.*`, `toast.*`, `nav.*`, `common.retry` and
// `notFound.*`.
//
// A door of its own, not named by the package root: an app that draws no console takes no shell.

export { default as Gate } from './Gate.svelte'
export { default as NotFound } from './NotFound.svelte'
export { default as Shell } from './Shell.svelte'
export type { GateProps, NotFoundProps, ShellProps } from './props.ts'
