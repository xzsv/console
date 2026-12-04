// The four questions a console asks, in words. They take the parts they need, so the logic
// that asks them can be tested without a rendered console.

import type { Confirm } from '@xzsv/dialog'
import type { Toaster } from '@xzsv/notify'

/** The words and numbers a sentence of the app is filled with. */
export type Vars = Readonly<Record<string, string | number>>

export type Ask = { readonly dialogs: Confirm; readonly t: (key: string, vars?: Vars) => string }

/** Delete something. Resolves true only when the reader chose Delete. */
export function askDelete({ dialogs, t }: Ask, name: string): Promise<boolean | undefined> {
	return dialogs.ask({
		title: t('dialog.delete.title', { name }),
		body: t('dialog.delete.body'),
		options: [{ value: true, label: t('common.delete'), danger: true }],
		cancel: t('common.cancel'),
	})
}

/** A chapter still holds problems: delete them with it, or stop here. */
export async function askForce(ask: Ask, count: number): Promise<boolean> {
	const { dialogs, t } = ask
	return (
		(await dialogs.ask({
			title: t('dialog.force.title'),
			body: t('dialog.force.body', { count }),
			options: [{ value: true, label: t('dialog.force.confirm'), danger: true }],
			cancel: t('common.cancel'),
		})) === true
	)
}

/** Leave a form that has unsaved edits. Resolves true only when the reader chose to drop them. */
export function askLeave({ dialogs, t }: Ask, name: string): Promise<boolean | undefined> {
	return dialogs.ask({
		title: t('dialog.leave.title'),
		body: t('dialog.leave.body', { name }),
		options: [{ value: true, label: t('dialog.leave.confirm'), danger: true }],
		cancel: t('common.keep'),
	})
}

/** A save that collided with another one: `reload` drops this side's edits, `over` wins. */
export function askConflict({ dialogs, t }: Ask, name: string, time: string): Promise<'reload' | 'over' | undefined> {
	return dialogs.ask({
		title: t('dialog.conflict.title'),
		body: t('dialog.conflict.body', { name, time }),
		options: [
			{ value: 'reload' as const, label: t('dialog.conflict.reload') },
			{ value: 'over' as const, label: t('dialog.conflict.over'), danger: true },
		],
		closedby: 'none',
	})
}
