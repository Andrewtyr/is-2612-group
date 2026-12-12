import test from 'node:test';
import assert from 'node:assert/strict';
import { validateMaterial } from '../src/material-store.mjs';

const element = { type: 'text', x: 10, y: 10, w: 70, h: 20, text: 'Привет мир', runs: [{ text: 'Привет ', bold: true }, { text: 'мир', color: '#ffcc00', underline: true }] };
const make = (value) => validateMaterial({ title: 'Проверка', slides: [{ type: 'content', title: 'Текст', bullets: [], elements: [value] }] }).slides[0].elements[0];

test('preserves formatted runs for presentation playback', () => {
  assert.deepEqual(make(element).runs, element.runs);
});

test('rejects mismatched text and invalid run styles', () => {
  assert.throws(() => make({ ...element, runs: [{ text: 'другое' }] }), /фрагмент/i);
  assert.throws(() => make({ ...element, runs: [{ text: 'Привет мир', color: 'red' }] }), /цвет/i);
  assert.throws(() => make({ ...element, runs: [{ text: 'Привет мир', bold: 'yes' }] }), /стиль/i);
  assert.throws(() => make({ ...element, runs: [{ text: 'Привет мир', fontSize: 200 }] }), /целое число/i);
  assert.throws(() => make({ ...element, runs: [{ text: 'Привет мир', fontFamily: 'Unknown' }] }), /шрифт/i);
});
