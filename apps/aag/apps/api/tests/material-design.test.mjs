import test from 'node:test';
import assert from 'node:assert/strict';
import { validateMaterial } from '../src/material-store.mjs';

test('slide design and transition survive saving', () => {
  const result = validateMaterial({ title: 'Тема', slides: [{ type: 'cover', title: 'Начало', design: 'aurora', transition: 'fade' }] });
  assert.equal(result.slides[0].design, 'aurora');
  assert.equal(result.slides[0].transition, 'fade');
});

test('unknown slide designs and transitions are rejected', () => {
  for (const patch of [{ design: 'something-else' }, { transition: 'spin-forever' }]) {
    assert.throws(() => validateMaterial({ title: 'Тема', slides: [{ type: 'cover', title: 'Начало', ...patch }] }));
  }
});

test('editable table and chart data survive material validation', () => {
  const place = { x: 10, y: 20, w: 70, h: 50 };
  const table = { type: 'table', ...place, cells: [['Имя', 'Баллы'], ['Анна', '8']] };
  const chart = { type: 'chart', ...place, chartType: 'column', labels: ['А', 'Б'], values: [4, 7] };
  const result = validateMaterial({ title: 'Данные', slides: [{ type: 'content', title: 'Результаты', bullets: [], elements: [table, chart] }] });
  assert.deepEqual(result.slides[0].elements[0].cells, table.cells);
  assert.deepEqual(result.slides[0].elements[1].values, chart.values);
});

test('table and chart refuse oversized content', () => {
  const place = { x: 10, y: 20, w: 70, h: 50 };
  for (const element of [
    { type: 'table', ...place, cells: Array.from({ length: 7 }, () => ['x']) },
    { type: 'chart', ...place, chartType: 'pie', labels: ['А', 'Б'], values: [-1, 4] },
  ]) assert.throws(() => validateMaterial({ title: 'Данные', slides: [{ type: 'content', title: 'Результаты', bullets: [], elements: [element] }] }));
});
