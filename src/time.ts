// Points in time as the reader writes them. Timestamps are milliseconds since the epoch everywhere.

/** Day, month, year and the minute, for a row in a table. */
export function dateTime(ms: number, locale: string): string {
	return new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' })
		.format(ms)
}
