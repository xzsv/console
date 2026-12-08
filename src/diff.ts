// What one audit entry changed: every path whose value differs between what a row was and what
// it became. Views are small and flat, so they are walked as plain records.

export type Change = { readonly path: string; readonly was: string; readonly now: string }

export function changes(before: unknown, after: unknown): Change[] {
	return diff('', before, after)
}

function diff(prefix: string, before: unknown, after: unknown): Change[] {
	if (JSON.stringify(before) === JSON.stringify(after)) return []
	if (isRecord(before) && isRecord(after)) {
		const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])]
		return keys.flatMap((key) => diff(prefix === '' ? key : `${prefix}.${key}`, before[key], after[key]))
	}
	return [{ path: prefix, was: show(before), now: show(after) }]
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function show(value: unknown): string {
	if (value === undefined) return '—'
	if (value === null) return 'null'
	const text = typeof value === 'string' ? value : JSON.stringify(value)
	return text !== undefined && text.length > 120 ? `${text.slice(0, 119)}…` : (text ?? '—')
}
