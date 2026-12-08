import { describe, expect, test } from 'bun:test'
import { changes } from '../src/diff.ts'

describe('what one audit entry changed', () => {
	test('lists every path whose value differs', () => {
		const list = changes(
			{ id: 'p1', position: 1, texts: { en: { title: 'Fox' }, id: { title: 'Rubah' } } },
			{ id: 'p1', position: 2, texts: { en: { title: 'Fox' }, id: { title: 'Rubah besar' } } },
		)
		expect(list).toEqual([
			{ path: 'position', was: '1', now: '2' },
			{ path: 'texts.id.title', was: 'Rubah', now: 'Rubah besar' },
		])
	})

	test('a created row comes out of nothing, a deleted one goes into nothing', () => {
		expect(changes(null, { id: 'p1' })).toEqual([{ path: '', was: 'null', now: '{"id":"p1"}' }])
		expect(changes({ id: 'p1' }, null)).toEqual([{ path: '', was: '{"id":"p1"}', now: 'null' }])
		expect(changes({ a: 1 }, { b: 2 })).toEqual([
			{ path: 'a', was: '1', now: '—' },
			{ path: 'b', was: '—', now: '2' },
		])
	})

	test('arrays are one value, long ones are cut', () => {
		const long = 'x'.repeat(200)
		expect(changes({ choices: ['a'] }, { choices: ['a', 'b'] })).toEqual([{
			path: 'choices',
			was: '["a"]',
			now: '["a","b"]',
		}])
		expect(changes({ code: long }, { code: `${long}y` })[0]?.now).toHaveLength(120)
	})

	test('nothing differs', () => {
		expect(changes({ a: { b: 1 } }, { a: { b: 1 } })).toEqual([])
	})
})
