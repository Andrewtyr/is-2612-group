import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const window = {};
runInNewContext(readFileSync(new URL('../src/rich-text.js', import.meta.url), 'utf8'), { window });

test('formats only the selected phrase and preserves styles while typing', () => {
  const element = { text: 'Текст для проверки' };
  window.aagRichText.format(element, 6, 9, 'bold', true);
  assert.deepEqual(JSON.parse(JSON.stringify(element.runs)), [
    { text: 'Текст ' }, { text: 'для', bold: true }, { text: ' проверки' },
  ]);
  window.aagRichText.replace(element, 'Текст для быстрой проверки');
  assert.equal(element.text, 'Текст для быстрой проверки');
  assert.equal(element.runs.map((run) => run.text).join(''), element.text);
  assert.equal(element.runs.find((run) => run.text.includes('для')).bold, true);
});

test('can clear formatting from a selected range', () => {
  const element = { text: 'abc', runs: [{ text: 'abc', italic: true, color: '#ff0000' }] };
  window.aagRichText.format(element, 0, 3, 'italic', undefined);
  window.aagRichText.format(element, 0, 3, 'color', undefined);
  assert.deepEqual(JSON.parse(JSON.stringify(element.runs)), [{ text: 'abc' }]);
});

test('stores different font and size only on selected text', () => {
  const element = { text: 'заголовок и текст' };
  window.aagRichText.format(element, 0, 9, 'fontFamily', 'Georgia');
  window.aagRichText.format(element, 0, 9, 'fontSize', 48);
  assert.equal(element.runs[0].fontFamily, 'Georgia');
  assert.equal(element.runs[0].fontSize, 48);
  assert.equal(element.runs.at(-1).fontSize, undefined);
});
