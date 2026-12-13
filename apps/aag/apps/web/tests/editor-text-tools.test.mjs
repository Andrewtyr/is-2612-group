import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const source = await readFile(new URL('../src/editor-text-tools.js', import.meta.url), 'utf8');
const window = {};
runInNewContext(source, { window });
const { changeCase, formatList } = window.editorTextTools;

test('ribbon changes Russian text case', () => {
  assert.equal(changeCase('Пример текста', 'upper'), 'ПРИМЕР ТЕКСТА');
  assert.equal(changeCase('ПРИМЕР ТЕКСТА', 'lower'), 'пример текста');
});

test('ribbon switches bullet and numbered lists without stacking markers', () => {
  assert.equal(formatList('Первый\nВторой', 'bullet'), '• Первый\n• Второй');
  assert.equal(formatList('• Первый\n• Второй', 'number'), '1. Первый\n2. Второй');
  assert.equal(formatList('1. Первый\n2. Второй', 'number'), 'Первый\nВторой');
});

test('one text box can contain separate numbered lists and ordinary paragraphs', () => {
  let value = 'Вступление\nПервый\nВторой\nПереход\nТретий\nЧетвёртый';
  value = formatList(value, 'number', value.indexOf('Первый'), value.indexOf('Переход'));
  assert.equal(value, 'Вступление\n1. Первый\n2. Второй\nПереход\nТретий\nЧетвёртый');
  value = formatList(value, 'number', value.indexOf('Третий'), value.length);
  assert.equal(value, 'Вступление\n1. Первый\n2. Второй\nПереход\n1. Третий\n2. Четвёртый');
  value = formatList(value, 'number', value.indexOf('Второй'), value.indexOf('Второй'));
  assert.equal(value, 'Вступление\n1. Первый\nВторой\nПереход\n1. Третий\n2. Четвёртый');
});
