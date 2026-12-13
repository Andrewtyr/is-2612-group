import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

test('frequent words grow and remain first in visual order', async () => {
  const source = await readFile(new URL('../src/word-cloud.js', import.meta.url), 'utf8');
  const context = { window: {} };
  runInNewContext(source, context);
  const result = context.window.layoutWordCloud([
    { text: 'сервис', count: 1 },
    { text: 'забота', count: 8 },
    { text: 'уют', count: 3 },
  ]);
  assert.equal(result[0].text, 'забота');
  assert.ok(result[0].fontSize > result[1].fontSize);
  assert.ok(result[1].fontSize > result[2].fontSize);
});
test('few distinct words are large and shrink as more different words arrive', async () => {
  const source = await readFile(new URL('../src/word-cloud.js', import.meta.url), 'utf8');
  const context = { window: {} };
  runInNewContext(source, context);
  const layout = context.window.layoutWordCloud;
  const makeWords = (n) => Array.from({ length: n }, (_, i) => ({ text: `слово${String(i).padStart(2, '0')}`, count: 1 }));
  const one = layout(makeWords(1));
  const three = layout(makeWords(3));
  const ten = layout(makeWords(10));
  const forty = layout(makeWords(40));
  assert.ok(one[0].fontSize >= 70, 'one tag should be prominent');
  assert.ok(one[0].fontSize > three[0].fontSize);
  assert.ok(three[0].fontSize > ten[0].fontSize);
  assert.ok(ten[0].fontSize > forty[0].fontSize);
  assert.equal(layout(makeWords(45)).length, 40);
  assert.equal(layout([]).length, 0);
});

test('long responses and invalid entries are safe to lay out', async () => {
  const source = await readFile(new URL('../src/word-cloud.js', import.meta.url), 'utf8');
  const context = { window: {} };
  runInNewContext(source, context);
  const result = context.window.layoutWordCloud([
    { text: '  полезная дискуссия об организации школьного питания  ', count: 8 },
    { text: 'интересно', count: 2 },
    { text: '', count: 5 },
    { text: 'ноль', count: 0 },
  ]);
  assert.equal(result.length, 2);
  assert.equal(result[0].text, 'полезная дискуссия об организации школьного питания');
  assert.ok(result.every(({ fontSize }) => fontSize >= 15));
});

test('frequent tags remain larger even as the number of unique tags grows', async () => {
  const source = await readFile(new URL('../src/word-cloud.js', import.meta.url), 'utf8');
  const context = { window: {} };
  runInNewContext(source, context);
  const words = Array.from({ length: 20 }, (_, i) => ({ text: `метка${i}`, count: i === 0 ? 20 : 1 }));
  const result = context.window.layoutWordCloud(words);
  assert.equal(result[0].text, 'метка0');
  assert.ok(result[0].fontSize >= result[1].fontSize * 2.5, 'repeated words should dominate the cloud');
  assert.ok(result.every(({ fontSize }) => fontSize >= 15));
});

test('less common words shrink as a popular word receives more answers', async () => {
  const source = await readFile(new URL('../src/word-cloud.js', import.meta.url), 'utf8');
  const context = { window: {} };
  runInNewContext(source, context);
  const few = context.window.layoutWordCloud([{ text: 'польза', count: 2 }, { text: 'скука', count: 1 }]);
  const many = context.window.layoutWordCloud([{ text: 'польза', count: 30 }, { text: 'скука', count: 1 }]);
  assert.ok(many[0].fontSize > few[0].fontSize);
  assert.ok(many[1].fontSize < few[1].fontSize);
});

test('tags occupy the full canvas without overlapping hitboxes', async () => {
  const source = await readFile(new URL('../src/word-cloud.js', import.meta.url), 'utf8');
  const context = { window: {} };
  runInNewContext(source, context);
  const words = Array.from({ length: 30 }, (_, index) => ({ text: `ответ${index}`, count: index === 0 ? 50 : index === 1 ? 20 : 1 }));
  const placed = context.window.layoutWordCloud(words, { width: 1000, height: 520 });
  assert.equal(placed.length, 30);
  assert.ok(Math.max(...placed.map((word) => word.x)) - Math.min(...placed.map((word) => word.x)) > 500);
  assert.ok(Math.max(...placed.map((word) => word.y)) - Math.min(...placed.map((word) => word.y)) > 260);
  for (let first = 0; first < placed.length; first++) for (let second = first + 1; second < placed.length; second++) {
    const a = placed[first], b = placed[second];
    const separated = Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2;
    assert.ok(separated, `${a.text} and ${b.text} overlap`);
  }
});
