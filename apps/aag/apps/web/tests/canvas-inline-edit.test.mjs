import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

class Element {
  constructor(tag = 'div') {
    this.tag = tag;
    this.children = [];
    this.listeners = {};
    this.style = {};
    this.dataset = {};
    this.classList = { add() {}, toggle() {} };
    this.contentEditable = 'inherit';
    this.textContent = '';
  }
  addEventListener(name, callback) { (this.listeners[name] ??= []).push(callback); }
  fire(name, event = {}) { for (const callback of this.listeners[name] ?? []) callback({ key: '', preventDefault() {}, ...event }); }
  append(...children) { this.children.push(...children); }
  setAttribute() {}
  querySelector(selector) { return selector === '.slide-object-text-content' ? this.children.find((child) => child.className === 'slide-object-text-content') : null; }
  closest(selector) { return selector === '.slide-object-text-content' && this.className === 'slide-object-text-content' ? this : null; }
  focus() { this.focused = true; }
  blur() { this.focused = false; this.fire('blur'); }
}

test('all interactive question types allow first-click editing of heading and explanation', () => {
  const source = readFileSync(new URL('../src/editor.js', import.meta.url), 'utf8');
  const helper = source.slice(source.indexOf('function editableCanvasText('), source.indexOf('function renderCanvas()'));
  let saved = 0;
  const make = vm.runInNewContext(`${helper}; editableCanvasText`, {
    isQuestion: (slide) => ['quiz', 'multi-quiz', 'poll', 'scale', 'text', 'word-cloud'].includes(slide.type),
    changed: () => { saved++; }, renderList() {}, renderCanvas() {}, renderFields() {}, message() {},
    window: {},
  });
  for (const type of ['quiz', 'multi-quiz', 'poll', 'scale', 'text', 'word-cloud']) {
    const slide = { type, title: 'Вопрос', body: '' };
    const heading = make(new Element('h2'), slide, 'title');
    heading.textContent = slide.title;
    heading.fire('pointerdown');
    assert.equal(heading.contentEditable, 'true', `${type}: heading is editable on first press`);
    heading.textContent = `${type} вопрос`;
    heading.blur();
    assert.equal(slide.title, `${type} вопрос`);
    const body = make(new Element('p'), slide, 'body');
    body.fire('pointerdown');
    body.textContent = 'Пояснение';
    body.blur();
    assert.equal(slide.body, 'Пояснение');
  }
  assert.equal(saved, 12);
});

test('answer choices update in place for one answer, multiple answers and polls', () => {
  const source = readFileSync(new URL('../src/editor.js', import.meta.url), 'utf8');
  const helper = source.slice(source.indexOf('function editableCanvasText('), source.indexOf('function renderCanvas()'));
  const make = vm.runInNewContext(`${helper}; editableCanvasText`, {
    isQuestion: () => true, changed() {}, renderList() {}, renderCanvas() {}, renderFields() {}, message() {}, window: {},
  });
  for (const type of ['quiz', 'multi-quiz', 'poll']) {
    const slide = { type, options: ['Первый', 'Второй'] };
    const option = make(new Element('li'), slide, 'options', 1);
    option.fire('pointerdown');
    option.textContent = 'Новый вариант';
    option.blur();
    assert.equal(slide.options[1], 'Новый вариант');
  }
});

test('answer cards on the slide edit options and mark correct choices', () => {
  const source = readFileSync(new URL('../src/editor.js', import.meta.url), 'utf8');
  const helpers = source.slice(source.indexOf('function setQuestionCorrectOption('), source.indexOf('function canvasResponsePlaceholder('));
  let saved = 0;
  const make = vm.runInNewContext(`${helpers}; canvasQuestionOptions`, {
    document: { createElement: (tag) => new Element(tag) },
    node: (tag, value) => { const element = new Element(tag); element.textContent = value; return element; },
    changed: () => { saved++; }, render() {}, renderCanvas() {}, renderFields() {}, renderList() {}, message() {},
  });
  for (const type of ['quiz', 'multi-quiz', 'poll']) {
    const slide = { type, options: ['Первый', 'Второй'], correctIndex: 0, correctIndices: [0] };
    const card = make(slide, { querySelector: () => null }).children[1];
    const input = card.children[type === 'poll' ? 1 : 2];
    input.value = 'Обновлённый вариант'; input.fire('input');
    assert.equal(slide.options[1], 'Обновлённый вариант', `${type}: option is saved from the canvas`);
    if (type !== 'poll') {
      const correct = card.children[1]; correct.checked = true; correct.fire('change');
      assert.equal(type === 'quiz' ? slide.correctIndex : slide.correctIndices.includes(1), type === 'quiz' ? 1 : true);
    }
  }
  assert.ok(saved >= 3);
});

test('slide text can be edited directly without arrow keys moving its box', () => {
  const window = {};
  const document = { createElement: (tag) => new Element(tag) };
  vm.runInNewContext(readFileSync(new URL('../src/slide-elements.js', import.meta.url), 'utf8'), { window, document });
  const slide = { elements: [{ type: 'text', text: 'Подзаголовок', x: 10, y: 10, w: 60, h: 20, color: '#fff', fontSize: 28, align: 'left' }] };
  let saved = 0;
  const surface = window.renderSlideElements(slide, { editable: true, onChange: () => { saved++; } });
  const box = surface.children[0];
  const content = box.querySelector('.slide-object-text-content');
  content.fire('pointerdown');
  box.fire('pointerdown', { target: content });
  assert.equal(content.contentEditable, 'true');
  content.textContent = 'Исправленный подзаголовок';
  box.fire('keydown', { target: content, key: 'ArrowLeft' });
  assert.equal(slide.elements[0].x, 10);
  content.blur();
  assert.equal(slide.elements[0].text, 'Исправленный подзаголовок');
  assert.equal(saved, 1);
});

test('editing selected text keeps existing phrase formatting', () => {
  const window = {};
  const document = { createElement: (tag) => new Element(tag) };
  vm.runInNewContext(readFileSync(new URL('../src/rich-text.js', import.meta.url), 'utf8'), { window });
  vm.runInNewContext(readFileSync(new URL('../src/slide-elements.js', import.meta.url), 'utf8'), { window, document });
  const element = { type: 'text', text: 'Текст', runs: [{ text: 'Те', bold: true }, { text: 'кст' }], x: 5, y: 5, w: 60, h: 20, color: '#fff', fontSize: 28, align: 'left' };
  const box = window.renderSlideElements({ elements: [element] }, { editable: true }).children[0];
  const content = box.querySelector('.slide-object-text-content');
  content.fire('pointerdown');
  content.textContent = 'Тест';
  content.blur();
  assert.equal(element.text, 'Тест');
  assert.equal(element.runs[0].bold, true);
});
