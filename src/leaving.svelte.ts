// The one form that may hold unsaved edits right now. The router's beforeLoad hook asks it
// before the selection changes, so nobody loses work to a stray click.

export type Leaving = {
	readonly dirty: boolean
	readonly name: string
	/** The address to return to when a cancelled back-button navigation has to be undone. */
	readonly location: string
	/** Lets the form go: its edits are dropped, the guard stays off until it is edited again. */
	drop(): void
}

type Held = { readonly form: Leaving; readonly token: object }

let held: Held | null = null

/** A form registers itself while it mounts; the cleanup releases it only if it is still the one held. */
export function holdLeaving(token: object, form: Leaving | null): void {
	if (form === null) {
		if (held?.token === token) held = null
		return
	}
	held = { form, token }
}

export function leavingForm(): Leaving | null {
	return held?.form ?? null
}
