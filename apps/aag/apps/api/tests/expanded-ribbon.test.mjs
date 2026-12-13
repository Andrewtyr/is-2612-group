import test from 'node:test';
import assert from 'node:assert/strict';
import { validateMaterial } from '../src/material-store.mjs';

const shapes = ['rectangle', 'rounded', 'ellipse', 'triangle', 'diamond', 'pentagon', 'hexagon', 'right-arrow', 'left-arrow', 'chevron', 'star', 'heart', 'parallelogram', 'trapezoid', 'line'];

test('all ribbon shapes survive presentation validation', () => {
  for (const shape of shapes) {
    const saved = validateMaterial({ title: 'Фигуры', slides: [{ type: 'content', title: 'Фигуры', bullets: [], elements: [{ type: 'shape', shape, x: 10, y: 10, w: 25, h: 25, color: '#bf9f62' }] }] });
    assert.equal(saved.slides[0].elements[0].shape, shape);
  }
  assert.throws(() => validateMaterial({ title: 'Фигуры', slides: [{ type: 'content', title: 'Фигуры', bullets: [], elements: [{ type: 'shape', shape: 'custom-path', x: 10, y: 10, w: 25, h: 25, color: '#bf9f62' }] }] }), { status: 400 });
});

test('new open fonts and paragraph formatting survive saving', () => {
  const saved = validateMaterial({ title: 'Текст', slides: [{ type: 'content', title: 'Текст', bullets: [], textStyles: { title: { fontFamily: 'PT Serif', fontSize: 64, bold: true, strike: true, lineHeight: 1.5 } }, elements: [{ type: 'text', x: 10, y: 20, w: 50, h: 20, text: 'Пример', color: '#ffffff', fontFamily: 'Montserrat', fontSize: 28, bold: false, strike: true, lineHeight: 2 }] }] });
  assert.equal(saved.slides[0].textStyles.title.fontFamily, 'PT Serif');
  assert.equal(saved.slides[0].textStyles.title.lineHeight, 1.5);
  assert.equal(saved.slides[0].elements[0].fontFamily, 'Montserrat');
  assert.equal(saved.slides[0].elements[0].strike, true);
  assert.equal(saved.slides[0].elements[0].lineHeight, 2);
});
