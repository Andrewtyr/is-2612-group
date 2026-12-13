import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

async function tools() {
  const source = await readFile(new URL('../src/editor-slide-tools.js', import.meta.url), 'utf8');
  const window = {};
  let nextId = 0;
  runInNewContext(source, { window, crypto: { randomUUID: () => `12345678-1234-4123-8123-${String(++nextId).padStart(12, '0')}` }, structuredClone });
  return window.editorSlideTools;
}

test('duplicated slides do not reuse element identities', async () => {
  const { duplicateSlide } = await tools();
  const original = { type: 'cover', title: 'Привет', elements: [{ id: 'a', type: 'text', text: 'Привет' }] };
  const copy = duplicateSlide(original);
  assert.equal(copy.title, 'Привет');
  assert.notEqual(copy.elements[0].id, original.elements[0].id);
  copy.elements[0].text = 'Другое';
  assert.equal(original.elements[0].text, 'Привет');
});

test('element layer order changes by one position', async () => {
  const { moveElement } = await tools();
  assert.equal(Array.from(moveElement(['a', 'b', 'c'], 1, 'forward')).join(','), 'a,c,b');
  assert.equal(Array.from(moveElement(['a', 'b', 'c'], 0, 'backward')).join(','), 'a,b,c');
});

test('new editor elements stay inside the slide', async () => {
  const { createElement } = await tools();
  for (const type of ['text', 'shape', 'image']) {
    const element = createElement(type, 'asset-id');
    assert.equal(element.type, type);
    assert.ok(element.x >= 0 && element.y >= 0 && element.x + element.w <= 100 && element.y + element.h <= 100);
    assert.ok(element.id);
  }
});

test('changing a simple slide layout keeps its content', async () => {
  const { setSlideLayout } = await tools();
  const cover = { type: 'cover', title: 'Добро пожаловать', body: 'Начало' };
  const content = setSlideLayout(cover, 'content');
  assert.equal(content.type, 'content');
  assert.equal(content.title, 'Добро пожаловать');
  assert.equal(content.body, 'Начало');
  assert.deepEqual(Array.from(content.bullets), []);
});

test('adding different question types keeps their creation order', async () => {
  const { insertQuestion } = await tools();
  const slides = [{ type: 'cover', title: 'Начало' }, { type: 'quiz', title: 'Вопрос 1' }];
  const result = insertQuestion(slides, 1, 0, { type: 'poll', title: 'Вопрос 2' });
  assert.equal(result.index, 2);
  assert.equal(Array.from(result.slides, (slide) => slide.title).join(','), 'Начало,Вопрос 1,Вопрос 2');
  assert.equal(slides.length, 2);
});

test('media resizing preserves proportions and stays inside the slide', async () => {
  const { resizeElement } = await tools();
  const start = { x: 20, y: 20, w: 40, h: 30 };
  const resized = resizeElement(start, 100, 100, 'se', true);
  assert.ok(Math.abs(resized.w / resized.h - 4 / 3) < .001);
  assert.ok(resized.x + resized.w <= 100 && resized.y + resized.h <= 100);
  const northwest = resizeElement(start, -100, -100, 'nw', true);
  assert.ok(northwest.x >= 0 && northwest.y >= 0);
  assert.equal(northwest.x + northwest.w, 60);
});

test('ready-made slide templates create editable content without shared objects', async () => {
  const { createTemplateSlide } = await tools();
  const first = createTemplateSlide('two-columns', 'aurora');
  const second = createTemplateSlide('two-columns', 'aurora');
  assert.equal(first.type, 'content');
  assert.equal(first.design, 'aurora');
  assert.equal(first.elements.length, 3);
  assert.notEqual(first.elements[0].id, second.elements[0].id);
  assert.ok(first.elements.every((item) => item.x + item.w <= 100 && item.y + item.h <= 100));
});

test('every template respects the saved element size limits', async () => {
  const { createTemplateSlide, templates } = await tools();
  for (const [id] of templates) {
    const slide = createTemplateSlide(id);
    for (const element of slide.elements) {
      assert.ok(element.w >= 5 && element.h >= 5, `${id}: ${element.type} is too small`);
    }
  }
});

test('all ready-made layouts omit decorative shapes and keep content inside the canvas', async () => {
  const { createTemplateSlide, templates } = await tools();
  for (const [id] of templates) {
    const slide = createTemplateSlide(id);
    assert.ok(slide.elements.every((item) => item.type !== 'shape'), `${id} has a decorative shape`);
    assert.ok(slide.elements.every((item) => item.x >= 0 && item.y >= 0 && item.x + item.w <= 100 && item.y + item.h <= 100), id);
  }
});

test('editor fits wide and classic slides within available width and height', async () => {
  const { fitSlideWidth } = await tools();
  const wide = fitSlideWidth(1300, 500, '16:9');
  const classic = fitSlideWidth(1300, 500, '4:3');
  assert.ok(wide <= 1300 && wide / (16 / 9) <= 500);
  assert.ok(classic <= 1300 && classic / (4 / 3) <= 500);
  assert.ok(wide > classic);
  assert.equal(fitSlideWidth(0, 500), 0);
});

test('layout gallery includes the nine standard editable layouts', async () => {
  const { createTemplateSlide, templates } = await tools();
  const standard = ['title', 'title-content', 'section', 'two-objects', 'comparison', 'title-only', 'blank', 'object-caption', 'image-caption'];
  assert.deepEqual(Array.from(templates.slice(0, 9), ([id]) => id), standard);
  for (const id of standard) {
    const slide = createTemplateSlide(id, 'ocean');
    assert.equal(slide.design, 'ocean');
    assert.ok(slide.title);
    assert.ok(slide.elements.every((item) => item.x >= 0 && item.y >= 0 && item.x + item.w <= 100 && item.y + item.h <= 100), id);
  }
  assert.equal(createTemplateSlide('blank').elements.length, 0);
});

test('ready-made layouts keep their editable blocks separate', async () => {
  const { createTemplateSlide, templates } = await tools();
  for (const [id] of templates) {
    const elements = createTemplateSlide(id).elements;
    for (let first = 0; first < elements.length; first++) for (let second = first + 1; second < elements.length; second++) {
      const a = elements[first], b = elements[second];
      const width = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      const height = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      assert.ok(width <= 0 || height <= 0, `${id}: blocks ${first + 1} and ${second + 1} overlap`);
    }
  }
});

test('old overlapping layouts are repaired without changing written text', async () => {
  const { repairLegacyTemplateSlide } = await tools();
  const slide = { type: 'content', elements: [
    { type: 'text', x: 8, y: 8, w: 84, h: 15, text: 'Мой заголовок' },
    { type: 'shape', x: 48, y: 30, w: 5, h: 53 },
    { type: 'text', x: 8, y: 32, w: 37, h: 44, text: 'Моя первая мысль' },
    { type: 'text', x: 55, y: 32, w: 37, h: 44, text: 'Моя вторая мысль' },
  ] };
  assert.equal(repairLegacyTemplateSlide(slide), true);
  assert.deepEqual(slide.elements.map((item) => item.text), ['Мой заголовок', 'Моя первая мысль', 'Моя вторая мысль']);
  assert.equal(repairLegacyTemplateSlide(slide), false);
  const custom = { type: 'content', elements: [{ type: 'shape', x: 48, y: 30, w: 5, h: 53 }] };
  assert.equal(repairLegacyTemplateSlide(custom), false);
  const summary = { type: 'closing', elements: [
    { type: 'text', x: 8, y: 9, w: 84, h: 16, text: 'Мои итоги' },
    { type: 'text', x: 11, y: 34, w: 78, h: 45, text: 'Мои выводы' },
    { type: 'shape', x: 8, y: 83, w: 24, h: 5 },
  ] };
  assert.equal(repairLegacyTemplateSlide(summary), true);
  assert.deepEqual(summary.elements.map((item) => item.text), ['Мои итоги', 'Мои выводы']);
});

test('moving a slide to a new position preserves its content', async () => {
  const { reorderSlide } = await tools();
  const slides = [{ title: 'A' }, { title: 'B' }, { title: 'C' }];
  const result = reorderSlide(slides, 0, 2);
  assert.equal(result.slides.map((slide) => slide.title).join(','), 'B,C,A');
  assert.equal(result.index, 2);
  assert.equal(slides[0].title, 'A');
});

test('aligning selected objects preserves their sizes', async () => {
  const { alignElements } = await tools();
  const items = [{ x: 8, y: 10, w: 20, h: 20 }, { x: 45, y: 35, w: 25, h: 15 }];
  const result = alignElements(items, [0, 1], 'left');
  assert.equal(result[1].x, 8);
  assert.equal(result[1].w, 25);
  assert.equal(items[1].x, 45);
});

test('modifier-click adds or removes an object from a selection', async () => {
  const { updateSelection } = await tools();
  assert.deepEqual(Array.from(updateSelection([], 1, false)), [1]);
  assert.deepEqual(Array.from(updateSelection([1], 2, true)), [1, 2]);
  assert.deepEqual(Array.from(updateSelection([1, 2], 1, true)), [2]);
  assert.deepEqual(Array.from(updateSelection([1, 2], 1, false)), [1, 2]);
});

test('pasted objects receive a new identity and remain on the slide', async () => {
  const { pasteElement } = await tools();
  const original = { id: 'old', type: 'text', x: 90, y: 80, w: 10, h: 20, text: 'Текст' };
  const copy = pasteElement(original);
  assert.notEqual(copy.id, original.id);
  assert.equal(copy.text, 'Текст');
  assert.ok(copy.x + copy.w <= 100 && copy.y + copy.h <= 100);
});
