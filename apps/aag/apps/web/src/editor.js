const $ = (id) => document.getElementById(id);
let csrf = null;
let materialId = Number(new URLSearchParams(location.search).get('material')) || null;
let selected = 0;
let selectedElement = -1;
let selectedElements = [];
let activeTab = 'presentation';
let ribbonTextKey = 'title';
let lastPresentationSlide = 0;
let material = { title: 'Новый материал', audience: '', description: '', slides: [{ type: 'cover', eyebrow: 'ПРЕЗЕНТАЦИЯ', title: 'Заголовок', body: 'Подзаголовок' }] };
let templateImports = [];
let dirtyRevision = 0;
let savedRevision = 0;
let saveTimer = null;
let savingPromise = null;
let saveBlocked = false;
let undoStack = [];
let redoStack = [];
let elementClipboard = null;
let lastSnapshot = null;
const message = (value) => { $('message').textContent = value; };
async function api(path, method = 'GET', data) {
  const response = await fetch(path, { method, credentials: 'same-origin', headers: { ...(data ? { 'content-type': 'application/json' } : {}), ...(csrf && method !== 'GET' ? { 'x-csrf-token': csrf } : {}) }, ...(data ? { body: JSON.stringify(data) } : {}) });
  const result = await response.json(); if (!response.ok) throw new Error(result.error ?? 'Не удалось сохранить материал.'); return result;
}
const node = (tag, value) => { const element = document.createElement(tag); element.textContent = value; return element; };
const current = () => material.slides[selected];
function changed() {
  const snapshot = JSON.stringify(material);
  if (lastSnapshot && snapshot !== lastSnapshot) { undoStack.push(lastSnapshot); if (undoStack.length > 40) undoStack.shift(); redoStack = []; }
  lastSnapshot = snapshot;
  dirtyRevision++;
  $('save-status').textContent = 'Несохранённые изменения';
  $('page-heading').textContent = material.title || 'Новый материал';
  clearTimeout(saveTimer);
  if (!saveBlocked) saveTimer = setTimeout(() => save().catch((issue) => message(issue.message)), 1200);
  $('undo-button').disabled = !undoStack.length;
  $('redo-button').disabled = !redoStack.length;
}
function renderList() {
  const box = $('slide-list'); box.replaceChildren();
  const labels = { quiz: 'Один ответ', 'multi-quiz': 'Несколько ответов', poll: 'Опрос', scale: 'Шкала', text: 'Свободный ответ', 'word-cloud': 'Облако тегов', leaderboard: 'Итоговый рейтинг', imported: 'Импорт', cover: 'Титульный', content: 'Слайд', closing: 'Завершение' };
  const questions = $('question-list'); questions.replaceChildren();
  material.slides.forEach((slide, index) => {
    const row = document.createElement('div'); row.className = 'slide-list-row'; row.draggable = true;
    row.addEventListener('dragstart', (event) => { event.dataTransfer.setData('text/plain', String(index)); event.dataTransfer.effectAllowed = 'move'; });
    row.addEventListener('dragover', (event) => { event.preventDefault(); row.classList.add('drag-over'); });
    row.addEventListener('dragleave', () => row.classList.remove('drag-over'));
    row.addEventListener('drop', (event) => {
      event.preventDefault(); row.classList.remove('drag-over');
      const source = Number(event.dataTransfer.getData('text/plain'));
      if (!Number.isInteger(source) || source === index) return;
      try { const result = window.editorSlideTools.reorderSlide(material.slides, source, index); material.slides = result.slides; selected = result.index; selectedElement = -1; selectedElements = []; changed(); render(); }
      catch (issue) { message(issue.message); }
    });
    row.append(node('span', String(index + 1)));
    const button = document.createElement('button'); button.type = 'button'; button.className = `slide-thumb${index === selected ? ' selected' : ''}`;
    button.setAttribute('aria-label', `Слайд ${index + 1}: ${slide.title || 'Без названия'}`);
    if (index === selected) button.setAttribute('aria-current', 'true');
    const preview = document.createElement('span'); preview.className = `slide-thumb-preview${isQuestion(slide) ? ' is-question' : ''}`;
    preview.dataset.design = slide.design || 'academy';
    if (slide.template?.importId && slide.template.page) preview.style.backgroundImage = `linear-gradient(#063825a0,#063825b8),url("/aag/api/imports/${slide.template.importId}/pages/${slide.template.page}")`;
    const title = node('strong', slide.title || 'Без названия'); preview.append(title);
    const lines = (slide.type === 'leaderboard' ? ['1. Участник', '2. Участник', '3. Участник'] : slide.options ?? slide.bullets ?? []).slice(0, 3);
    if (lines.length) { const list = document.createElement('span'); list.className = 'slide-thumb-lines'; lines.forEach((value) => list.append(node('i', value))); preview.append(list); }
    else if (slide.body) preview.append(node('em', slide.body));
    button.append(preview, node('small', labels[slide.type] ?? 'Слайд'));
    button.addEventListener('click', () => { selected = index; if (!isInteractiveSlide(slide)) lastPresentationSlide = index; selectedElement = -1; selectedElements = []; setTab(isInteractiveSlide(slide) ? 'interactive' : 'presentation'); });
    row.append(button); box.append(row);
    if (isQuestion(slide)) { const questionButton = button.cloneNode(true); questionButton.addEventListener('click', () => { selected = index; selectedElement = -1; selectedElements = []; setTab('interactive'); }); questions.append(questionButton); }
  });
  $('slide-counter').textContent = `${material.slides.length} ${material.slides.length === 1 ? 'слайд' : material.slides.length < 5 ? 'слайда' : 'слайдов'}`;
}
const isQuestion = (slide) => ['quiz', 'multi-quiz', 'poll', 'scale', 'text', 'word-cloud'].includes(slide?.type);
const isInteractiveSlide = (slide) => isQuestion(slide) || slide?.type === 'leaderboard';
function setTab(tab) {
  activeTab = tab;
  $('editor-panel').dataset.ribbon = tab;
  for (const [name, id] of Object.entries({ presentation: 'presentation-tab', insert: 'insert-tab', interactive: 'interactive-tab', design: 'design-tab' })) $(id).setAttribute('aria-selected', String(tab === name));
  render();
}
function editableCanvasText(element, slide, key, index = -1) {
  element.addEventListener('click', () => { ribbonTextKey = key === 'eyebrow' ? 'title' : key; selectedElement = -1; selectedElements = []; window.refreshEditorRibbon?.(); });
  if (!isQuestion(slide)) return element;
  const label = index >= 0 ? `Вариант ${index + 1}` : key === 'title' ? 'Вопрос' : key === 'eyebrow' ? 'Метка' : 'Текст слайда';
  element.title = 'Нажмите, чтобы изменить текст';
  element.setAttribute('aria-label', `${label}: нажмите для редактирования`);
  element.addEventListener('pointerdown', () => { element.contentEditable = 'true'; });
  if (key === 'body' && !slide.body) {
    element.classList.add('canvas-body-placeholder');
    element.title = 'Нажмите, чтобы добавить текст';
    element.setAttribute('aria-label', 'Добавить текст на слайд');
  }
  element.addEventListener('click', () => { element.contentEditable = 'true'; element.focus(); });
  element.addEventListener('keydown', (event) => {
    if (element.contentEditable !== 'true') return;
    if (event.key === 'Escape') { element.textContent = index >= 0 ? slide.options[index] : slide[key] || ''; element.blur(); }
    else if (event.key === 'Enter' && (key !== 'body' || !event.shiftKey)) { event.preventDefault(); element.blur(); }
  });
  element.addEventListener('blur', () => {
    if (element.contentEditable !== 'true') return;
    element.contentEditable = 'false';
    const oldValue = index >= 0 ? slide.options[index] : slide[key] || '';
    const value = element.textContent.trim();
    const limit = index >= 0 ? 300 : key === 'title' ? 200 : key === 'eyebrow' ? 100 : 1500;
    if ((!value && (index >= 0 || key === 'title')) || value.length > limit) { element.textContent = oldValue; return message(`Проверьте ${label.toLowerCase()}: не более ${limit} символов.`); }
    if (value === oldValue) return;
    if (index >= 0) slide.options[index] = value; else slide[key] = value;
    changed(); renderList(); renderCanvas(); renderFields();
  });
  return element;
}
function setQuestionCorrectOption(slide, index, checked) {
  if (slide.type === 'poll') return true;
  if (slide.type === 'quiz') { slide.correctIndex = index; return true; }
  const selected = new Set(slide.correctIndices || []);
  if (checked) selected.add(index); else selected.delete(index);
  if (!selected.size) { message('Нужен хотя бы один правильный вариант.'); return false; }
  slide.correctIndices = [...selected].sort((a, b) => a - b);
  return true;
}
function removeQuestionOption(slide, index) {
  if (slide.options.length <= 2) return;
  slide.options.splice(index, 1);
  if (slide.type === 'quiz') slide.correctIndex = Math.max(0, Math.min(slide.options.length - 1, (slide.correctIndex || 0) - (index < (slide.correctIndex || 0) ? 1 : 0)));
  if (slide.type === 'multi-quiz') { slide.correctIndices = (slide.correctIndices || []).filter((item) => item !== index).map((item) => item > index ? item - 1 : item); if (!slide.correctIndices.length) slide.correctIndices = [0]; }
  changed(); render();
}
function canvasQuestionOptions(slide, box) {
  const list = document.createElement('ol'); list.className = 'canvas-answer-list'; list.setAttribute('aria-label', 'Варианты ответа: редактирование на слайде');
  slide.options.forEach((value, index) => {
    const row = document.createElement('li'); row.className = `canvas-answer-row${slide.type === 'poll' ? ' is-poll' : ''}`;
    const isCorrect = slide.type === 'quiz' ? slide.correctIndex === index : (slide.correctIndices || []).includes(index);
    row.classList.toggle('is-correct', slide.type !== 'poll' && isCorrect);
    row.append(node('span', String(index + 1).padStart(2, '0')));
    if (slide.type !== 'poll') {
      const correct = document.createElement('input'); correct.type = slide.type === 'quiz' ? 'radio' : 'checkbox'; correct.name = slide.type === 'quiz' ? 'canvas-correct-option' : `canvas-correct-option-${index}`; correct.checked = isCorrect; correct.title = 'Правильный ответ'; correct.setAttribute('aria-label', `Вариант ${index + 1} правильный`);
      correct.addEventListener('change', () => { if (!setQuestionCorrectOption(slide, index, correct.checked)) { correct.checked = true; return; } changed(); renderCanvas(); renderFields(); });
      row.append(correct);
    }
    const input = document.createElement('input'); input.type = 'text'; input.value = value; input.maxLength = 300; input.placeholder = `Вариант ${index + 1}`; input.setAttribute('aria-label', `Текст варианта ${index + 1}`);
    input.addEventListener('input', () => { const next = input.value.trim(); if (!next || next === slide.options[index]) return; slide.options[index] = next; const preview = box.querySelector(`.canvas-statistics-preview [data-option-index="${index}"]`); if (preview) preview.textContent = next; changed(); });
    input.addEventListener('blur', () => { input.value = slide.options[index]; renderList(); renderFields(); });
    row.append(input);
    const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'canvas-answer-remove'; remove.textContent = '×'; remove.title = `Удалить вариант ${index + 1}`; remove.setAttribute('aria-label', remove.title); remove.disabled = slide.options.length <= 2; remove.addEventListener('click', () => removeQuestionOption(slide, index)); row.append(remove);
    list.append(row);
  });
  const addRow = document.createElement('li'); addRow.className = 'canvas-answer-add-row';
  const add = document.createElement('button'); add.type = 'button'; add.className = 'canvas-answer-add'; add.textContent = '＋ Добавить вариант'; add.disabled = slide.options.length >= 6; add.addEventListener('click', () => { slide.options.push(`Вариант ${slide.options.length + 1}`); changed(); render(); }); addRow.append(add); list.append(addRow);
  return list;
}
function canvasResponsePlaceholder(slide) {
  const panel = document.createElement('div'); panel.className = 'canvas-response-placeholder';
  const content = slide.type === 'word-cloud' ? ['Облако ответов', 'Слова участников появятся здесь во время показа.'] : slide.type === 'text' ? ['Свободный ответ', 'Участники напишут ответ на своих устройствах.'] : ['Шкала ответов', 'Участники выберут значение на своих устройствах.'];
  panel.append(node('strong', content[0]), node('span', content[1]));
  return panel;
}
function renderCanvas() {
  const slide = current(); const box = $('canvas');
  box.dataset.design = slide.design || 'academy';
  const chart = ['quiz', 'multi-quiz', 'poll', 'scale', 'text'].includes(slide.type);
  box.classList.toggle('canvas-question-layout', isQuestion(slide) && (chart || !!slide.elements?.length));
  box.classList.remove('canvas-question-centered');
  box.classList.toggle('canvas-word-cloud', slide.type === 'word-cloud');
  box.style.removeProperty('background');
  box.style.backgroundImage = ''; box.style.backgroundSize = ''; box.style.backgroundPosition = '';
  box.style.aspectRatio = material.aspectRatio === '4:3' ? '4 / 3' : '16 / 9';
  window.applySlideTextPosition(box, slide);
  if (slide.type === 'imported' || (slide.elements && !isQuestion(slide))) {
    box.replaceChildren(window.renderSlideElements(slide, { editable: true, aspectRatio: material.aspectRatio, selectedIndex: selectedElement, selectedIndexes: selectedElements,
      onSelect: (index, event) => {
        const additive = event.ctrlKey || event.metaKey || event.shiftKey;
        selectedElements = window.editorSlideTools.updateSelection(selectedElements.length ? selectedElements : selectedElement >= 0 ? [selectedElement] : [], index, additive);
        selectedElement = selectedElements.at(-1) ?? -1;
        box.querySelectorAll('.slide-object').forEach((item, itemIndex) => item.classList.toggle('selected', selectedElements.includes(itemIndex)));
        $('align-objects').disabled = selectedElements.length < 2; renderFields(); window.refreshEditorRibbon?.();
        return selectedElements;
      },
      onChange: () => { changed(); renderList(); renderFields(); },
    }));
    return;
  }
  box.replaceChildren(editableCanvasText(node('small', slide.eyebrow || 'ААГ ИНТЕРАКТИВ'), slide, 'eyebrow'), editableCanvasText(node('h2', slide.title || 'Заголовок'), slide, 'title'));
  box.style.aspectRatio = material.aspectRatio === '4:3' ? '4 / 3' : '16 / 9';
  if (slide.background) box.style.background = slide.background; else box.style.removeProperty('background');
  box.style.backgroundImage = slide.template ? `linear-gradient(#002a20b8,#002a20c9),url("/aag/api/imports/${slide.template.importId}/pages/${slide.template.page}")` : '';
  box.style.backgroundSize = slide.template ? 'cover' : '';
  box.style.backgroundPosition = slide.template ? 'center' : '';
  if (slide.body || isQuestion(slide)) box.append(editableCanvasText(node('p', slide.body || ''), slide, 'body'));
  if (slide.type === 'leaderboard') box.append(window.renderLeaderboardSlide([], { preview: true, showPoints: window.showPointsOnSlide(slide) }));
  if (slide.options?.length) box.append(canvasQuestionOptions(slide, box));
  else if (slide.bullets?.length) { const list = document.createElement('ul'); slide.bullets.forEach((value) => list.append(node('li', value))); box.append(list); }
  if (['word-cloud', 'text'].includes(slide.type)) box.append(canvasResponsePlaceholder(slide));
  if (slide.type === 'scale') box.append(node('p', `Оценка от 1 до ${slide.maxValue}`));
  const side = document.createElement('div'); side.className = 'canvas-question-side';
  const mediaIndexes = (slide.elements ?? []).map((element, index) => ['image', 'video'].includes(element.type) ? index : -1).filter((index) => index >= 0);
  if (isQuestion(slide) && mediaIndexes.length) {
    const media = document.createElement('div'); media.className = 'question-media-preview';
    media.append(window.renderSlideElements({ elements: mediaIndexes.map((index) => slide.elements[index]) }, { editable: true, aspectRatio: material.aspectRatio, selectedIndex: mediaIndexes.indexOf(selectedElement), onSelect: (index) => { selectedElement = mediaIndexes[index]; box.querySelectorAll('.slide-object').forEach((item) => item.classList.remove('selected')); media.querySelectorAll('.slide-object')[index]?.classList.add('selected'); renderFields(); }, onChange: () => { changed(); renderFields(); } })); side.append(media);
  }
  if (chart) {
    const preview = document.createElement('aside'); preview.className = 'canvas-statistics-preview';
    preview.append(node('strong', 'Предпросмотр статистики'), node('small', 'Ответили: 0'));
    const labels = slide.options ?? (slide.type === 'scale' ? Array.from({ length: slide.maxValue }, (_, index) => String(index + 1)) : []);
    labels.slice(0, 6).forEach((label, index) => { const row = document.createElement('div'); const caption = node('span', label); caption.dataset.optionIndex = String(index); if (slide.options) { caption.title = 'Нажмите, чтобы изменить вариант ответа'; caption.addEventListener('pointerdown', (event) => event.preventDefault()); caption.addEventListener('click', () => box.querySelectorAll('.canvas-answer-row input[type="text"]')[index]?.focus()); } row.append(caption, node('b', '0')); preview.append(row); });
    side.append(preview);
  }
  if (side.childElementCount) box.append(side);
  if (isQuestion(slide) && slide.elements?.some((element) => ['text', 'shape'].includes(element.type))) {
    box.append(window.renderQuestionOverlay(slide, { editable: true, aspectRatio: material.aspectRatio, selectedIndex: selectedElement, onSelect: (index) => { selectedElement = index; box.querySelectorAll('.slide-object').forEach((item) => item.classList.remove('selected')); const overlayIndex = slide.elements.slice(0, index + 1).filter((element) => ['text', 'shape'].includes(element.type)).length - 1; box.querySelectorAll('.question-slide-overlay .slide-object')[overlayIndex]?.classList.add('selected'); renderFields(); }, onChange: () => { changed(); renderList(); renderFields(); } }));
  }
  window.applyTextStyles(box, slide);
}
function field(label, key, kind = 'input', help = '') {
  const wrapper = document.createElement('label'); wrapper.textContent = label;
  const input = document.createElement(kind === 'textarea' ? 'textarea' : 'input'); input.name = key;
  input.value = Array.isArray(current()[key]) ? current()[key].join(key === 'correctIndices' ? ', ' : '\n') : String(current()[key] ?? '');
  if (kind === 'number') { input.type = 'number'; input.min = ['correctIndex', 'speedBonusPercent', 'points'].includes(key) ? '0' : '5'; input.max = key === 'speedBonusPercent' ? '50' : key === 'points' ? '1000' : key === 'timeSeconds' ? '300' : key === 'maxValue' ? '10' : '5'; if (key === 'maxValue') input.step = '5'; }
  input.addEventListener('input', () => { current()[key] = ['correctIndex', 'points', 'speedBonusPercent', 'timeSeconds', 'maxValue'].includes(key) ? Number(input.value) : key === 'correctIndices' ? input.value.split(/[\s,;]+/).filter(Boolean).map(Number) : ['options', 'bullets'].includes(key) ? input.value.split('\n').map((value) => value.trim()).filter(Boolean) : input.value; changed(); renderList(); renderCanvas(); });
  wrapper.append(input); if (help) wrapper.append(node('small', help)); return wrapper;
}
function optionEditor(slide) {
  const section = document.createElement('fieldset'); section.className = 'studio-options';
  section.append(node('legend', slide.type === 'poll' ? 'Варианты ответа' : 'Варианты и правильные ответы'));
  slide.options.forEach((value, index) => {
    const row = document.createElement('div'); row.className = 'studio-option-row';
    if (slide.type !== 'poll') {
      const correct = document.createElement('input'); correct.type = slide.type === 'quiz' ? 'radio' : 'checkbox'; correct.name = slide.type === 'quiz' ? 'correct-option' : `correct-option-${index}`;
      correct.checked = slide.type === 'quiz' ? slide.correctIndex === index : (slide.correctIndices || []).includes(index);
      correct.setAttribute('aria-label', `Вариант ${index + 1} правильный`);
      correct.addEventListener('change', () => {
        if (!setQuestionCorrectOption(slide, index, correct.checked)) { correct.checked = true; return; }
        changed(); renderCanvas();
      });
      row.append(correct);
    }
    const input = document.createElement('input'); input.type = 'text'; input.value = value; input.maxLength = 300; input.setAttribute('aria-label', `Текст варианта ${index + 1}`);
    input.addEventListener('input', () => { slide.options[index] = input.value; changed(); renderList(); renderCanvas(); });
    row.append(input);
    const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'button-secondary'; remove.textContent = '×'; remove.title = `Удалить вариант ${index + 1}`; remove.setAttribute('aria-label', remove.title); remove.disabled = slide.options.length <= 2;
    remove.addEventListener('click', () => removeQuestionOption(slide, index));
    row.append(remove); section.append(row);
  });
  const add = document.createElement('button'); add.type = 'button'; add.className = 'button-secondary studio-add-option'; add.textContent = '＋ Добавить вариант'; add.disabled = slide.options.length >= 6;
  add.addEventListener('click', () => { slide.options.push(`Вариант ${slide.options.length + 1}`); changed(); render(); });
  section.append(add);
  return section;
}
function elementField(label, key, kind = 'input') {
  const element = current().elements[selectedElement];
  const wrapper = document.createElement('label'); wrapper.textContent = label;
  const input = document.createElement(kind === 'textarea' ? 'textarea' : 'input');
  input.value = String(element[key] ?? (['focalX', 'focalY'].includes(key) ? 50 : ['rotation', 'startTime'].includes(key) ? 0 : ''));
  if (key === 'color') input.type = 'color';
  if (key === 'fontSize') { input.type = 'number'; input.min = '12'; input.max = '72'; }
  const numeric = ['x', 'y', 'w', 'h', 'rotation', 'focalX', 'focalY', 'startTime'].includes(key);
  if (numeric) { input.type = 'number'; input.dataset.mediaKey = key; input.min = key === 'rotation' ? '-180' : ['w', 'h'].includes(key) ? '5' : '0'; input.max = key === 'rotation' ? '180' : key === 'startTime' ? '36000' : '100'; input.step = ['x', 'y', 'w', 'h'].includes(key) ? 'any' : '1'; }
  input.addEventListener('input', () => {
    if (numeric && !input.checkValidity()) return;
    if (['w', 'h'].includes(key)) { const delta = Number(input.value) - element[key]; Object.assign(element, window.editorSlideTools.resizeElement(element, key === 'w' ? delta : 0, key === 'h' ? delta : 0, 'se', ['image', 'video'].includes(element.type) && element.lockAspect !== false)); }
    else { element[key] = key === 'fontSize' || numeric ? Number(input.value) : input.value; if (key === 'x') element.x = Math.min(100 - element.w, element.x); if (key === 'y') element.y = Math.min(100 - element.h, element.y); }
    wrapper.closest('.form')?.querySelectorAll('[data-media-key]').forEach((field) => { if (field !== input && Number.isFinite(element[field.dataset.mediaKey])) field.value = String(Math.round(element[field.dataset.mediaKey] * 100) / 100); });
    changed(); renderCanvas();
  });
  wrapper.append(input); return wrapper;
}
function richTextField(element) {
  const section = document.createElement('div'); section.className = 'rich-text-field';
  const label = document.createElement('label'); label.textContent = 'Текст';
  const area = document.createElement('textarea'); area.value = element.text;
  area.maxLength = 1000;
  const preview = document.createElement('div'); preview.className = 'rich-text-preview'; preview.style.color = element.color || '#17251c'; preview.setAttribute('aria-label', 'Предпросмотр оформления текста');
  const refresh = () => {
    preview.replaceChildren();
    for (const run of element.runs?.length ? element.runs : [{ text: element.text }]) {
      const span = document.createElement('span'); span.textContent = run.text;
      if (run.bold) span.style.fontWeight = '700';
      if (run.italic) span.style.fontStyle = 'italic';
      if (run.underline) span.style.textDecoration = 'underline';
      if (run.color) span.style.color = run.color;
      if (run.fontSize) span.style.fontSize = `${Math.max(12, Math.min(32, run.fontSize / 2))}px`;
      if (run.fontFamily) span.style.fontFamily = `"${run.fontFamily}", sans-serif`;
      preview.append(span);
    }
  };
  area.addEventListener('input', () => { window.aagRichText.replace(element, area.value); changed(); renderCanvas(); refresh(); });
  label.append(area); section.append(label);
  const hint = node('small', 'Выделите часть текста в поле и примените оформление. Результат показан ниже.'); section.append(hint);
  const toolbar = document.createElement('div'); toolbar.className = 'rich-text-toolbar';
  const apply = (property, value) => {
    if (area.selectionStart === area.selectionEnd) return message('Сначала выделите нужные слова в поле текста.');
    window.aagRichText.format(element, area.selectionStart, area.selectionEnd, property, value);
    changed(); renderCanvas(); refresh(); area.focus(); message('');
  };
  for (const [label, property, value] of [['Ж', 'bold', true], ['К', 'italic', true], ['Ч', 'underline', true]]) {
    const button = document.createElement('button'); button.type = 'button'; button.className = 'button-secondary'; button.textContent = label;
    button.title = { bold: 'Жирный', italic: 'Курсив', underline: 'Подчёркнутый' }[property];
    button.setAttribute('aria-label', button.title);
    button.addEventListener('click', () => apply(property, value)); toolbar.append(button);
  }
  const colorLabel = document.createElement('label'); colorLabel.textContent = 'Цвет фрагмента';
  const color = document.createElement('input'); color.type = 'color'; color.value = element.color || '#ffffff';
  color.addEventListener('input', () => apply('color', color.value)); colorLabel.append(color); toolbar.append(colorLabel);
  const font = document.createElement('select'); font.setAttribute('aria-label', 'Шрифт выделенного текста');
  font.append(new Option('Шрифт фрагмента', ''));
  window.aagFonts.forEach((name) => font.append(new Option(name, name)));
  font.addEventListener('change', () => { if (font.value) apply('fontFamily', font.value); font.value = ''; }); toolbar.append(font);
  const size = document.createElement('input'); size.type = 'number'; size.min = '12'; size.max = '72'; size.placeholder = 'Размер'; size.setAttribute('aria-label', 'Размер выделенного текста');
  size.addEventListener('change', () => { if (size.value && size.checkValidity()) apply('fontSize', Number(size.value)); size.value = ''; }); toolbar.append(size);
  const clear = document.createElement('button'); clear.type = 'button'; clear.className = 'button-secondary'; clear.textContent = 'Очистить стиль';
  clear.addEventListener('click', () => { for (const property of ['bold', 'italic', 'underline', 'color', 'fontSize', 'fontFamily']) apply(property, undefined); }); toolbar.append(clear);
  section.append(toolbar, preview); refresh(); return section;
}
function appendElementFields(box, slide) {
    if (selectedElement >= 0 && slide.elements[selectedElement]) {
      const element = slide.elements[selectedElement];
      box.append(node('h3', 'Выбранный элемент'));
      const geometry = document.createElement('div'); geometry.className = 'media-geometry';
      geometry.append(elementField('Слева, %', 'x'), elementField('Сверху, %', 'y'), elementField('Ширина, %', 'w'), elementField('Высота, %', 'h')); box.append(geometry);
      if (element.type === 'text') box.append(richTextField(element), elementField('Размер шрифта', 'fontSize'));
      if (['text', 'shape'].includes(element.type)) box.append(elementField('Цвет', 'color'));
      if (element.type === 'table') {
        const label = document.createElement('label'); label.textContent = 'Таблица: столбцы разделяйте знаком |, строки — переносом';
        const area = document.createElement('textarea'); area.value = element.cells.map((row) => row.join(' | ')).join('\n');
        area.addEventListener('change', () => {
          const cells = area.value.split('\n').map((row) => row.split('|').map((cell) => cell.trim()));
          if (cells.length < 2 || cells.length > 6 || cells[0].length < 2 || cells[0].length > 6 || cells.some((row) => row.length !== cells[0].length || row.some((cell) => cell.length > 100))) return message('Таблица: от 2 до 6 строк и столбцов, до 100 знаков в ячейке.');
          element.cells = cells; changed(); renderCanvas(); message('');
        }); label.append(area); box.append(label);
      }
      if (element.type === 'chart') {
        const typeLabel = document.createElement('label'); typeLabel.textContent = 'Вид диаграммы';
        const typeSelect = document.createElement('select');
        for (const [value, name] of [['column', 'Столбцы'], ['bar', 'Полосы'], ['pie', 'Круговая']]) typeSelect.append(new Option(name, value));
        typeSelect.value = element.chartType;
        typeSelect.addEventListener('change', () => { element.chartType = typeSelect.value; changed(); renderCanvas(); });
        typeLabel.append(typeSelect); box.append(typeLabel);
        const label = document.createElement('label'); label.textContent = 'Данные: название | число, каждая строка отдельно';
        const area = document.createElement('textarea'); area.value = element.labels.map((name, index) => `${name} | ${element.values[index]}`).join('\n');
        area.addEventListener('change', () => {
          const rows = area.value.split('\n').map((row) => row.split('|').map((part) => part.trim()));
          const values = rows.map((row) => Number(row[1]));
          if (rows.length < 2 || rows.length > 6 || rows.some((row, index) => row.length !== 2 || !row[0] || row[0].length > 60 || !row[1] || !Number.isFinite(values[index]) || values[index] < 0 || values[index] > 10000)) return message('Диаграмма: от 2 до 6 строк, числа от 0 до 10000.');
          element.labels = rows.map((row) => row[0]); element.values = values; changed(); renderCanvas(); message('');
        }); label.append(area); box.append(label);
      }
      if (['image', 'video'].includes(element.type)) {
        const check = (label, key, fallback) => { const field = document.createElement('label'); field.className = 'media-checkbox'; const input = document.createElement('input'); input.type = 'checkbox'; input.checked = element[key] ?? fallback; input.addEventListener('change', () => { element[key] = input.checked; changed(); renderCanvas(); }); field.append(input, document.createTextNode(label)); return field; };
        box.append(check('Сохранять пропорции', 'lockAspect', true), elementField('Поворот, °', 'rotation'));
        const fit = document.createElement('label'); fit.textContent = 'Изображение в рамке'; const select = document.createElement('select'); select.append(new Option('Вписать целиком', 'contain'), new Option('Заполнить с обрезкой', 'cover')); select.value = element.fit || 'contain'; select.addEventListener('change', () => { element.fit = select.value; changed(); renderCanvas(); renderFields(); }); fit.append(select); box.append(fit);
        if (element.fit === 'cover') box.append(elementField('Центр обрезки X, %', 'focalX'), elementField('Центр обрезки Y, %', 'focalY'));
        const center = document.createElement('button'); center.type = 'button'; center.textContent = 'По центру слайда'; center.addEventListener('click', () => { element.x = (100 - element.w) / 2; element.y = (100 - element.h) / 2; changed(); render(); }); box.append(center);
        const fill = document.createElement('button'); fill.type = 'button'; fill.textContent = 'На весь слайд'; fill.addEventListener('click', () => { Object.assign(element, { x: 0, y: 0, w: 100, h: 100, fit: 'cover', rotation: 0 }); changed(); render(); }); box.append(fill);
        const replace = document.createElement('label'); replace.textContent = 'Заменить файл'; const file = document.createElement('input'); file.type = 'file'; file.accept = element.type === 'video' ? 'video/mp4,video/webm' : 'image/png,image/jpeg'; file.addEventListener('change', () => { if (file.files[0]) uploadMedia(file.files[0], element).catch((issue) => message(issue.message)); }); replace.append(file); box.append(replace);
        if (element.type === 'video') {
          box.append(check('Автоматически запускать', 'autoplay', false), check('Без звука', 'muted', true), check('Повторять ролик', 'loop', false), elementField('Начать с секунды', 'startTime'));
          box.append(node('small', 'Автозапуск со звуком может блокироваться браузером. Настройки повтора и звука для ссылок зависят от видеосервиса.'));
          const preview = document.createElement('button'); preview.type = 'button'; preview.textContent = 'Посмотреть видео'; preview.addEventListener('click', () => window.open(element.url || `/aag/api/assets/${element.assetId}`, '_blank', 'noopener')); box.append(preview);
          const link = document.createElement('button'); link.type = 'button'; link.textContent = 'Заменить ссылку'; link.addEventListener('click', () => addVideoLink(element)); box.append(link);
        }
        box.append(node('small', 'Перетаскивайте элемент и угловые маркеры. Shift при изменении размера — свободные пропорции. Стрелки — точное перемещение.'));
      }
      if (element.type === 'shape') { const label = document.createElement('label'); label.textContent = 'Фигура'; const select = document.createElement('select'); for (const [value, name] of window.aagShapeCatalog) select.append(new Option(name, value)); select.value = element.shape || 'rectangle'; select.addEventListener('change', () => { element.shape = select.value; changed(); renderCanvas(); }); label.append(select); box.append(label); }
      if (element.type === 'text') {
        box.append(fontPicker(element.fontFamily, (value) => { element.fontFamily = value; changed(); renderCanvas(); }));
        const bold = document.createElement('label'); const input = document.createElement('input'); input.type = 'checkbox'; input.checked = !!element.bold; bold.append(input, document.createTextNode(' Жирный текст')); input.addEventListener('change', () => { element.bold = input.checked; changed(); renderCanvas(); }); box.append(bold);
        const italic = document.createElement('label'); const italicInput = document.createElement('input'); italicInput.type = 'checkbox'; italicInput.checked = !!element.italic; italic.append(italicInput, document.createTextNode(' Курсив')); italicInput.addEventListener('change', () => { element.italic = italicInput.checked; changed(); renderCanvas(); }); box.append(italic);
        const alignment = document.createElement('label'); alignment.textContent = 'Выравнивание'; const select = document.createElement('select'); for (const [value, name] of [['left', 'Слева'], ['center', 'По центру'], ['right', 'Справа']]) { const option = document.createElement('option'); option.value = value; option.textContent = name; select.append(option); } select.value = element.align; select.addEventListener('change', () => { element.align = select.value; changed(); renderCanvas(); }); alignment.append(select); box.append(alignment);
      }
      const duplicate = document.createElement('button'); duplicate.type = 'button'; duplicate.textContent = 'Дублировать элемент'; duplicate.addEventListener('click', () => { if (slide.elements.length >= 40) return message('На слайде может быть не более 40 элементов.'); const copy = structuredClone(element); copy.id = crypto.randomUUID(); copy.x = Math.min(100 - copy.w, copy.x + 4); copy.y = Math.min(100 - copy.h, copy.y + 4); slide.elements.splice(selectedElement + 1, 0, copy); selectedElement++; changed(); render(); }); box.append(duplicate);
      const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Удалить элемент'; remove.addEventListener('click', () => { slide.elements.splice(selectedElement, 1); selectedElement = -1; changed(); render(); }); box.append(remove);
    } else box.append(node('p', 'Выберите элемент на слайде или добавьте надпись/фигуру.'));
}
function fontPicker(value, update) {
  const label = document.createElement('label'); label.textContent = 'Шрифт';
  const select = document.createElement('select');
  window.aagFonts.forEach((font) => select.append(new Option(font, font)));
  select.value = value || 'Manrope';
  select.addEventListener('change', () => update(select.value)); label.append(select); return label;
}
function textFormatting(box, slide) {
  const section = document.createElement('fieldset'); section.className = 'text-formatting';
  section.append(node('legend', 'Оформление текста'));
  for (const [key, name, size, bold] of [['title', 'Заголовок / вопрос', 64, true], ['body', 'Основной текст', 32, false], ['options', 'Пункты / варианты ответа', 35, false]]) {
    const row = document.createElement('div'); row.className = 'text-format-row'; row.append(node('strong', name));
    const currentStyle = () => slide.textStyles?.[key] || { fontFamily: 'Manrope', fontSize: size, bold };
    const update = (name, value) => { slide.textStyles ||= {}; slide.textStyles[key] = { ...currentStyle(), [name]: value }; changed(); renderCanvas(); };
    row.append(fontPicker(currentStyle().fontFamily, (value) => update('fontFamily', value)));
    const label = document.createElement('label'); label.textContent = 'Размер';
    const input = document.createElement('input'); input.type = 'number'; input.min = '12'; input.max = '96'; input.value = currentStyle().fontSize;
    input.addEventListener('change', () => { if (input.checkValidity() && input.value) update('fontSize', Number(input.value)); }); label.append(input); row.append(label);
    const weight = document.createElement('label'), check = document.createElement('input'); check.type = 'checkbox'; check.checked = currentStyle().bold;
    check.addEventListener('change', () => update('bold', check.checked)); weight.append(check, document.createTextNode(' Жирный')); row.append(weight);
    section.append(row);
  }
  const reset = document.createElement('button'); reset.type = 'button'; reset.className = 'button-secondary'; reset.textContent = 'Вернуть стандартное оформление';
  reset.addEventListener('click', () => { delete slide.textStyles; changed(); renderCanvas(); renderFields(); }); section.append(reset);
  box.append(section);
}
function questionTemplatePicker(slide) {
  const section = document.createElement('fieldset'); section.className = 'question-template-picker';
  section.append(node('legend', 'Шаблон интерактивного слайда'));
  const label = document.createElement('label'); label.textContent = 'Презентация';
  const select = document.createElement('select'); select.append(new Option('Стандартный зелёный фон', ''));
  for (const imported of templateImports) select.append(new Option(imported.name, imported.id));
  if (slide.template && !templateImports.some((entry) => entry.id === slide.template.importId)) select.append(new Option('Ранее загруженный шаблон', slide.template.importId));
  select.value = slide.template?.importId || '';
  select.addEventListener('change', () => {
    if (select.value) slide.template = { importId: select.value, page: 1 };
    else delete slide.template;
    changed(); renderCanvas(); renderFields();
  });
  label.append(select); section.append(label);
  if (slide.template) {
    const pageLabel = document.createElement('label'); pageLabel.textContent = 'Страница для фона';
    const pageSelect = document.createElement('select');
    const count = templateImports.find((entry) => entry.id === slide.template.importId)?.slideCount ?? slide.template.page;
    for (let page = 1; page <= count; page++) pageSelect.append(new Option(`Страница ${page}`, String(page)));
    pageSelect.value = String(slide.template.page);
    pageSelect.addEventListener('change', () => { slide.template.page = Number(pageSelect.value); changed(); renderCanvas(); renderFields(); });
    pageLabel.append(pageSelect); section.append(pageLabel);
    const image = document.createElement('img'); image.className = 'question-template-preview'; image.alt = 'Предпросмотр шаблона'; image.src = `/aag/api/imports/${slide.template.importId}/pages/${slide.template.page}`; section.append(image);
  }
  const upload = document.createElement('label'); upload.textContent = 'Загрузить новый PPTX или PDF';
  const file = document.createElement('input'); file.type = 'file'; file.accept = '.pptx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation';
  file.addEventListener('change', async () => { try { if (file.files?.[0]) await uploadQuestionTemplate(file.files[0], slide); } catch (issue) { message(issue.message); } finally { file.value = ''; } });
  upload.append(file); section.append(upload, node('small', 'До 50 МБ. Выберите страницу после загрузки. Она будет фоном под вопросом и диаграммой; текст исходного файла останется частью картинки.'));
  return section;
}
async function uploadQuestionTemplate(file, targetSlide) {
  const extension = file.name.toLowerCase().split('.').pop();
  if (!['pdf', 'pptx'].includes(extension) || file.size > 50 * 1024 * 1024) throw new Error('Выберите PPTX или PDF до 50 МБ.');
  message('Преобразуем страницы шаблона…');
  const type = extension === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
  const response = await fetch('/aag/api/imports', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': type, 'x-file-name': encodeURIComponent(file.name), 'x-csrf-token': csrf }, body: file });
  const result = await response.json(); if (!response.ok) throw new Error(result.error ?? 'Не удалось загрузить шаблон.');
  if (targetSlide !== current()) throw new Error('Слайд изменился. Выберите страницу загруженного шаблона снова.');
  templateImports.unshift({ id: result.imported.id, name: result.imported.name, slideCount: result.imported.slideCount });
  targetSlide.template = { importId: result.imported.id, page: 1 };
  changed(); render(); message(`Шаблон загружен: ${result.imported.slideCount} страниц. Сейчас выбрана первая.`);
}
function renderFields() {
  const slide = current(); const box = $('fields'); box.replaceChildren();
  window.refreshEditorRibbon?.();
  if (slide.type === 'imported') {
    box.append(node('p', 'Исходный слайд сохранён как изображение. Поверх можно добавить текст, фигуры, изображения и видео и изменить их положение и размер.'));
    box.append(field('Название для списка слайдов', 'title'), field('Заметки ведущего', 'note', 'textarea'));
    appendElementFields(box, slide);
    return;
  }
  if (slide.elements && !isQuestion(slide)) {
    box.append(field('Название слайда', 'title'), field('Заметки ведущего', 'note', 'textarea'));
    const background = document.createElement('label'); background.textContent = 'Фон слайда'; const color = document.createElement('input'); color.type = 'color'; color.value = slide.background || '#006f37'; color.addEventListener('input', () => { slide.background = color.value; changed(); renderCanvas(); window.refreshEditorRibbon?.(); }); background.append(color); box.append(background);
    appendElementFields(box, slide);
    return;
  }
  box.append(field('Заголовок', 'title'), field('Метка над заголовком', 'eyebrow'), field('Текст', 'body', 'textarea'));
  if (slide.type === 'leaderboard') box.append(node('p', 'Слайд показывает 10 лучших участников и обновляется во время показа. При запуске включите рейтинг; итоговые баллы появятся здесь автоматически.'));
  textFormatting(box, slide);
  if (!isInteractiveSlide(slide)) {
    const editParts = document.createElement('button'); editParts.type = 'button'; editParts.className = 'button-secondary'; editParts.textContent = 'Редактировать части текста отдельно';
    editParts.addEventListener('click', () => { ensureElements(); selectedElement = 0; changed(); render(); });
    box.append(editParts);
  }
  if (isQuestion(slide)) {
    const label = document.createElement('label');
    const value = node('span', `${slide.textOffsetY ?? 0}%`);
    label.append(document.createTextNode('Сдвиг текста вверх / вниз '), value);
    const input = document.createElement('input'); input.type = 'range'; input.min = '-12'; input.max = '12'; input.step = '1'; input.value = String(slide.textOffsetY ?? 0);
    input.addEventListener('input', () => { slide.textOffsetY = Number(input.value); value.textContent = `${slide.textOffsetY}%`; changed(); renderCanvas(); });
    label.append(input); box.append(label);
  }
  if (isQuestion(slide)) box.append(questionTemplatePicker(slide));
  if (isQuestion(slide)) { const background = document.createElement('label'); background.textContent = 'Фон слайда'; const color = document.createElement('input'); color.type = 'color'; color.value = slide.background || '#006f37'; color.addEventListener('input', () => { slide.background = color.value; changed(); renderCanvas(); window.refreshEditorRibbon?.(); }); background.append(color); box.append(background); }
  if (!isQuestion(slide)) { const background = document.createElement('label'); background.textContent = 'Фон слайда'; const color = document.createElement('input'); color.type = 'color'; color.value = slide.background || '#006f37'; color.addEventListener('input', () => { slide.background = color.value; changed(); renderCanvas(); window.refreshEditorRibbon?.(); }); background.append(color); box.append(background); }
  if (['content', 'closing'].includes(slide.type)) box.append(field('Пункты — по одному на строку', 'bullets', 'textarea'));
  if (['quiz', 'multi-quiz', 'poll'].includes(slide.type)) box.append(optionEditor(slide));
  if (slide.type === 'scale') box.append(field('Верхняя граница шкалы: 5 или 10', 'maxValue', 'number'));
  if (['quiz', 'multi-quiz', 'poll', 'scale', 'text', 'word-cloud'].includes(slide.type)) box.append(field('Время, секунд', 'timeSeconds', 'number'));
  if (['quiz', 'multi-quiz', 'text'].includes(slide.type)) box.append(field(slide.type === 'text' ? 'Баллы при ручной проверке (0 — без оценки)' : 'Баллы', 'points', 'number'));
  if (['quiz', 'multi-quiz'].includes(slide.type)) box.append(field('Бонус за скорость, %', 'speedBonusPercent', 'number'));
  if (['quiz', 'multi-quiz', 'poll', 'scale'].includes(slide.type)) {
    const setting = document.createElement('label'); setting.textContent = 'Диаграмма результатов';
    const select = document.createElement('select');
    const chartOptions = [['column', 'Вертикальные столбцы'], ['horizontal', 'Горизонтальные полосы'], ...(slide.type === 'multi-quiz' ? [] : [['pie', 'Круговая']])];
    for (const [value, label] of chartOptions) { const option = document.createElement('option'); option.value = value; option.textContent = label; select.append(option); }
    select.value = ['column', 'horizontal'].includes(slide.statisticsChart) ? slide.statisticsChart : slide.type === 'multi-quiz' ? 'column' : slide.statisticsChart === 'pie' ? 'pie' : 'horizontal';
    select.addEventListener('change', () => { slide.statisticsChart = select.value; changed(); });
    setting.append(select); box.append(setting);
  }
  if (['quiz', 'multi-quiz', 'poll', 'scale', 'text'].includes(slide.type)) {
    const setting = document.createElement('label'); setting.textContent = 'Расположение статистики на экране показа';
    const select = document.createElement('select');
    select.append(new Option('Справа от вопроса', 'side'), new Option('По центру под вопросом', 'center'));
    select.value = slide.statisticsPlacement || 'side';
    select.addEventListener('change', () => { slide.statisticsPlacement = select.value; changed(); renderCanvas(); });
    setting.append(select); box.append(setting);
  }
  if (isQuestion(slide)) { const hint = document.createElement('p'); hint.textContent = 'Статистика видна на слайде сразу и обновляется по мере ответов. Изменения редактора попадут в новый показ; в уже запущенном показе положение меняется кнопкой в пульте ведущего.'; box.append(hint); }
  if (isInteractiveSlide(slide)) { const setting = document.createElement('label'); const input = document.createElement('input'); input.type = 'checkbox'; input.checked = window.showPointsOnSlide(slide); input.addEventListener('change', () => { slide.showPoints = input.checked; changed(); render(); }); setting.append(input, document.createTextNode(' Показывать баллы участнику на этом слайде')); box.append(setting); }
  if (isQuestion(slide) && slide.elements?.length) appendElementFields(box, slide);
  box.append(field('Заметки ведущего', 'note', 'textarea'));
}
function render() {
  if (selectedElement < 0) selectedElements = [];
  renderList(); renderCanvas(); renderFields(); const question = isQuestion(current());
  $('show-points-on-slide').checked = window.showPointsOnSlide(current());
  $('editor-panel').dataset.ribbon = activeTab;
  $('inspector-title').textContent = isInteractiveSlide(current()) ? 'Интерактивный элемент' : 'Свойства слайда';
  $('inspector-kind').textContent = isInteractiveSlide(current()) ? ({ quiz: 'ОДИН ОТВЕТ', 'multi-quiz': 'НЕСКОЛЬКО ОТВЕТОВ', poll: 'ОПРОС', scale: 'ШКАЛА', text: 'СВОБОДНЫЙ ОТВЕТ', 'word-cloud': 'ОБЛАКО ТЕГОВ', leaderboard: 'ИТОГОВЫЙ РЕЙТИНГ' }[current().type]) : 'СЛАЙД';
  $('current-slide-label').textContent = `Слайд ${selected + 1} из ${material.slides.length}`;
  $('canvas-aspect-label').textContent = material.aspectRatio || '16:9';
  $('move-up').disabled = selected === 0; $('move-down').disabled = selected === material.slides.length - 1;
  $('delete-slide').disabled = material.slides.length === 1; $('duplicate-slide').disabled = material.slides.length >= 150;
  for (const id of ['add-text', 'add-shape', 'add-table', 'add-chart']) $(id).disabled = isInteractiveSlide(current());
  for (const id of ['add-image', 'add-video', 'add-video-link']) $(id).disabled = current().type === 'leaderboard';
  $('layer-back').disabled = $('layer-front').disabled = selectedElement < 0 || !current().elements;
  $('align-objects').disabled = selectedElements.length < 2;
  $('undo-button').disabled = !undoStack.length; $('redo-button').disabled = !redoStack.length;
  $('question-up').disabled = !question || selected === 0; $('question-down').disabled = !question || selected === material.slides.length - 1;
  $('question-overview').replaceChildren(question ? node('h2', current().title) : node('p', 'В этом материале пока нет вопросов.'));
  for (const id of ['question-add-text', 'question-add-shape', 'question-add-image', 'question-add-video', 'question-add-video-link']) $(id).disabled = !question;
  window.refreshEditorRibbon?.();
  requestAnimationFrame(fitEditorCanvas);
}
function fitEditorCanvas() {
  if (!document.body.classList.contains('editor-mode') || window.innerWidth <= 900) return;
  const center = document.querySelector('#editor-panel .editor-center');
  const panel = center?.querySelector('.canvas-panel');
  const footer = center?.querySelector('.studio-canvas-footer');
  if (!center || !panel || !footer) return;
  const style = getComputedStyle(center);
  const width = center.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const height = center.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) - footer.offsetHeight - 8;
  if (width <= 0 || height <= 0) return;
  const fitted = window.editorSlideTools.fitSlideWidth(width, height, material.aspectRatio);
  panel.style.width = `${fitted}px`;
  footer.style.width = `${fitted}px`;
}
window.addEventListener('resize', fitEditorCanvas);
new ResizeObserver(() => requestAnimationFrame(fitEditorCanvas)).observe(document.querySelector('#editor-panel .editor-center'));
function startEditing() { $('login-panel').hidden = true; $('editor-panel').hidden = false; document.body.classList.add('editor-mode'); $('material-title').value = material.title; $('material-audience').value = material.audience || ''; $('material-description').value = material.description || ''; $('aspect-ratio').value = material.aspectRatio || '16:9'; $('page-heading').textContent = material.title; $('save-status').textContent = materialId ? `Сохранено · версия ${material.version}` : 'Новый материал'; lastSnapshot = JSON.stringify(material); render(); }
async function load() {
  if (materialId) material = (await api(`/aag/api/materials/${materialId}`)).material;
  const repaired = material.slides.filter((slide) => window.editorSlideTools.repairLegacyTemplateSlide(slide)).length;
  templateImports = (await api('/aag/api/imports')).imports;
  startEditing();
  if (repaired) { changed(); message(`Исправлено макетов с наложением: ${repaired}. Изменения сохраняются.`); }
}
async function save() {
  clearTimeout(saveTimer);
  if (saveBlocked) throw new Error('Правки не сохранены. Обновите страницу, чтобы загрузить новую версию материала.');
  if (savingPromise) return savingPromise;
  if (materialId && dirtyRevision === savedRevision) return material;
  savingPromise = (async () => {
    while (!materialId || dirtyRevision !== savedRevision) {
      const revision = dirtyRevision;
      const snapshot = structuredClone(material);
      $('save-status').textContent = 'Сохраняется…';
      try {
        const result = await api(materialId ? `/aag/api/materials/${materialId}` : '/aag/api/materials', materialId ? 'PUT' : 'POST', snapshot);
        materialId = result.material.id;
        material.version = result.material.version;
        lastSnapshot = JSON.stringify(material);
        history.replaceState({}, '', `?material=${materialId}`);
        savedRevision = revision;
        message('');
      } catch (issue) {
        if (/другой вкладке/.test(issue.message)) saveBlocked = true;
        $('save-status').textContent = 'Ошибка сохранения';
        throw issue;
      }
    }
    $('save-status').textContent = `Сохранено · версия ${material.version}`;
    return material;
  })();
  try { return await savingPromise; } finally { savingPromise = null; }
}
function applyHistory(source, destination) {
  if (!source.length) return;
  destination.push(JSON.stringify(material));
  const version = material.version;
  material = JSON.parse(source.pop());
  material.version = version;
  lastSnapshot = JSON.stringify(material);
  selected = Math.min(selected, material.slides.length - 1); selectedElement = -1;
  dirtyRevision++;
  $('material-title').value = material.title; $('material-audience').value = material.audience || ''; $('material-description').value = material.description || '';
  $('aspect-ratio').value = material.aspectRatio || '16:9';
  $('page-heading').textContent = material.title;
  $('save-status').textContent = 'Несохранённые изменения';
  clearTimeout(saveTimer);
  if (!saveBlocked) saveTimer = setTimeout(() => save().catch((issue) => message(issue.message)), 1200);
  render();
}
$('undo-button').addEventListener('click', () => applyHistory(undoStack, redoStack));
$('redo-button').addEventListener('click', () => applyHistory(redoStack, undoStack));
document.addEventListener('keydown', (event) => {
  const target = event.target;
  if (target.closest?.('input,textarea,select,[contenteditable="true"]') || !document.body.classList.contains('editor-mode')) return;
  const shortcut = event.ctrlKey || event.metaKey;
  const key = event.key.toLowerCase();
  if (shortcut && key === 'z') { event.preventDefault(); applyHistory(undoStack, redoStack); }
  else if (shortcut && key === 'y') { event.preventDefault(); applyHistory(redoStack, undoStack); }
  else if (shortcut && key === 'c' && current().elements?.[selectedElement]) { event.preventDefault(); elementClipboard = structuredClone(current().elements[selectedElement]); message('Элемент скопирован.'); }
  else if (shortcut && key === 'v' && elementClipboard) {
    event.preventDefault(); const elements = ensureElements();
    if (elements.length >= 40) return message('На слайде может быть не более 40 элементов.');
    elements.push(window.editorSlideTools.pasteElement(elementClipboard)); selectedElement = elements.length - 1; selectedElements = [selectedElement]; changed(); render();
  }
});
for (const id of ['material-title', 'material-audience', 'material-description']) $(id).addEventListener('input', (event) => { material[{ 'material-title': 'title', 'material-audience': 'audience', 'material-description': 'description' }[id]] = event.target.value; changed(); });
$('aspect-ratio').addEventListener('change', (event) => { material.aspectRatio = event.target.value; changed(); render(); });
$('presentation-tab').addEventListener('click', () => setTab('presentation'));
$('interactive-tab').addEventListener('click', () => setTab('interactive'));
$('insert-tab').addEventListener('click', () => setTab('insert'));
$('design-tab').addEventListener('click', () => setTab('design'));
document.querySelectorAll('[data-add="content"]').forEach((button) => button.addEventListener('click', () => { if (material.slides.length >= 150) return; material.slides.splice(selected + 1, 0, { type: 'content', title: 'Новый слайд', bullets: [], design: current().design || 'academy' }); selected++; selectedElement = -1; activeTab = 'presentation'; changed(); render(); }));
for (const [id, label] of window.editorSlideTools.templates) {
  const button = document.createElement('button'); button.type = 'button'; button.className = 'layout-choice'; button.dataset.layout = id;
  const thumbnail = document.createElement('span'); thumbnail.className = `layout-thumbnail layout-${id}`; thumbnail.setAttribute('aria-hidden', 'true');
  for (let index = 0; index < 3; index++) thumbnail.append(document.createElement('i'));
  const name = document.createElement('span'); name.textContent = label; button.append(thumbnail, name);
  button.addEventListener('click', () => addTemplateSlide(id)); $('layout-gallery').append(button);
}
document.querySelector('.layout-picker').addEventListener('toggle', (event) => {
  if (!event.target.open) return;
  const bounds = event.target.querySelector('summary').getBoundingClientRect();
  const gallery = $('layout-gallery');
  gallery.style.top = `${Math.min(bounds.bottom + 5, window.innerHeight - Math.min(480, window.innerHeight * .7))}px`;
  gallery.style.left = `${Math.max(8, Math.min(bounds.left, window.innerWidth - Math.min(490, window.innerWidth - 16)))}px`;
});
function addTemplateSlide(id) {
  if (material.slides.length >= 150) return message('Достигнут предел: 150 слайдов.');
  const slide = window.editorSlideTools.createTemplateSlide(id, current().design || 'academy');
  material.slides.splice(selected + 1, 0, slide);
  selected++; selectedElement = -1; activeTab = 'presentation'; document.querySelector('.layout-picker').open = false; changed(); render();
}
function makeQuestion(type) {
  const common = { type, title: 'Новый вопрос', design: current().design || 'academy', timeSeconds: 30, showStatistics: ['poll', 'multi-quiz'].includes(type), showPoints: ['quiz', 'multi-quiz', 'text'].includes(type) };
  return type === 'quiz' ? { ...common, options: ['Вариант 1', 'Вариант 2'], correctIndex: 0, points: 100, speedBonusPercent: 0 } : type === 'multi-quiz' ? { ...common, options: ['Вариант 1', 'Вариант 2', 'Вариант 3'], correctIndices: [0, 2], points: 100, speedBonusPercent: 0 } : type === 'poll' ? { ...common, options: ['Да', 'Нет'] } : type === 'scale' ? { ...common, maxValue: 5 } : type === 'word-cloud' ? { ...common, title: 'Какие слова приходят вам на ум?', timeSeconds: 45 } : { ...common, points: 0 };
}
document.querySelectorAll('[data-question-kind]').forEach((button) => button.addEventListener('click', () => { if (material.slides.length >= 150) return message('В материале может быть не более 150 слайдов.'); const result = window.editorSlideTools.insertQuestion(material.slides, selected, lastPresentationSlide, makeQuestion(button.dataset.questionKind)); material.slides = result.slides; selected = result.index; selectedElement = -1; activeTab = 'interactive'; changed(); render(); }));
$('add-leaderboard-slide').addEventListener('click', () => { if (material.slides.length >= 150) return message('В материале может быть не более 150 слайдов.'); material.slides.splice(selected + 1, 0, { type: 'leaderboard', eyebrow: 'ИТОГИ', title: 'Рейтинг участников', body: 'Результаты обновляются во время проведения', design: current().design || 'academy', showPoints: true }); selected++; selectedElement = -1; selectedElements = []; activeTab = 'interactive'; changed(); render(); });
$('show-points-on-slide').addEventListener('change', (event) => { current().showPoints = event.currentTarget.checked; changed(); render(); });
function ensureElements() {
  const slide = current();
  if (slide.elements) return slide.elements;
  if (isQuestion(slide)) return (slide.elements = []);
  if (slide.type === 'imported') return (slide.elements = []);
  const color = window.editorSlideTools.designInk(slide.design || 'academy');
  slide.elements = [{ id: crypto.randomUUID(), type: 'text', x: 8, y: 18, w: 84, h: 20, text: slide.title, color, fontSize: 52, bold: true, align: 'left' }];
  if (slide.body) slide.elements.push({ id: crypto.randomUUID(), type: 'text', x: 8, y: 48, w: 84, h: 30, text: slide.body, color, fontSize: 28, bold: false, align: 'left' });
  if (slide.bullets?.length) slide.elements.push({ id: crypto.randomUUID(), type: 'text', x: 8, y: 52, w: 84, h: 35, text: slide.bullets.map((value) => `• ${value}`).join('\n'), color, fontSize: 28, bold: false, align: 'left' });
  const styles = [slide.textStyles?.title, ...(slide.body ? [slide.textStyles?.body] : []), ...(slide.bullets?.length ? [slide.textStyles?.options] : [])];
  slide.elements.forEach((element, index) => { if (styles[index]) Object.assign(element, styles[index], { fontSize: Math.min(72, styles[index].fontSize) }); });
  return slide.elements;
}
$('add-text').addEventListener('click', () => { if ((current().elements?.length || 0) >= 40) return message('На слайде может быть не более 40 элементов.'); const elements = ensureElements(); if (elements.length >= 40) return message('На слайде может быть не более 40 элементов.'); const element = window.editorSlideTools.createElement('text'); element.color = current().type === 'imported' ? '#17251c' : window.editorSlideTools.designInk(current().design || 'academy'); elements.push(element); selectedElement = elements.length - 1; changed(); render(); });
window.addEditorShape = (shape = 'rectangle') => { if ((current().elements?.length || 0) >= 40) return message('На слайде может быть не более 40 элементов.'); const elements = ensureElements(); if (elements.length >= 40) return message('На слайде может быть не более 40 элементов.'); const element = window.editorSlideTools.createElement('shape'); element.shape = shape; if (shape === 'line') Object.assign(element, { w: 38, h: 8 }); if (['star', 'heart', 'pentagon', 'hexagon'].includes(shape)) Object.assign(element, { w: 20, h: 26 }); elements.push(element); selectedElement = elements.length - 1; changed(); render(); };
$('add-shape').addEventListener('click', () => window.addEditorShape());
for (const type of ['table', 'chart']) $(`add-${type}`).addEventListener('click', () => {
  if ((current().elements?.length || 0) >= 40) return message('На слайде может быть не более 40 элементов.');
  const elements = ensureElements();
  if (elements.length >= 40) return message('На слайде может быть не более 40 элементов.');
  elements.push(window.editorSlideTools.createElement(type)); selectedElement = elements.length - 1; changed(); render();
});
$('question-add-text').addEventListener('click', () => { const elements = ensureElements(); if (elements.length >= 40) return message('На слайде может быть не более 40 элементов.'); const element = window.editorSlideTools.createElement('text'); element.color = window.editorSlideTools.designInk(current().design || 'academy'); elements.push(element); selectedElement = elements.length - 1; changed(); render(); });
$('question-add-shape').addEventListener('click', () => window.addEditorShape());
async function uploadMedia(file, replacement = null) {
  const contentType = file.type || ({ png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', mp4: 'video/mp4', webm: 'video/webm' }[file.name.split('.').pop().toLowerCase()]);
  const video = ['video/mp4', 'video/webm'].includes(contentType);
  if (!['image/png', 'image/jpeg', 'video/mp4', 'video/webm'].includes(contentType) || file.size > (video ? 100 : 10) * 1024 * 1024) throw new Error('Выберите PNG/JPEG до 10 МБ или MP4/WebM до 100 МБ.');
  if (replacement && replacement.type !== (video ? 'video' : 'image')) throw new Error('Выберите файл того же типа.');
  const targetSlide = current();
  if ((targetSlide.elements?.length || 0) >= 40 && !replacement) throw new Error('На слайде может быть не более 40 элементов.');
  message('Загружаем медиафайл…');
    const response = await fetch('/aag/api/assets', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': contentType, 'x-csrf-token': csrf }, body: file });
    const result = await response.json(); if (!response.ok) throw new Error(result.error ?? 'Не удалось загрузить медиафайл.');
    if (targetSlide !== current()) throw new Error('Слайд изменился. Выберите файл ещё раз.');
    if (replacement) { replacement.assetId = result.asset.id; delete replacement.url; delete replacement.provider; }
    else {
    const elements = ensureElements();
    const element = window.editorSlideTools.createElement(video ? 'video' : 'image', result.asset.id);
    if (!video) {
      const localUrl = URL.createObjectURL(file);
      try { const image = new Image(); image.src = localUrl; await image.decode(); const ratio = image.naturalWidth / image.naturalHeight; const slideRatio = material.aspectRatio === '4:3' ? 4 / 3 : 16 / 9; element.h = element.w * slideRatio / ratio; if (element.h > 70) { element.h = 70; element.w = element.h * ratio / slideRatio; } element.w = Math.max(5, element.w); element.h = Math.max(5, element.h); element.x = (100 - element.w) / 2; element.y = (100 - element.h) / 2; } finally { URL.revokeObjectURL(localUrl); }
    }
    elements.push(element); selectedElement = elements.length - 1;
    }
    changed(); render(); message('Медиа добавлено. Выберите его на слайде, чтобы изменить размер, обрезку и положение.');
}
for (const id of ['add-image', 'add-video']) $(id).addEventListener('change', async (event) => { const input = event.currentTarget; try { if (input.files[0]) await uploadMedia(input.files[0]); } catch (issue) { message(issue.message); } finally { input.value = ''; } });
for (const id of ['question-add-image', 'question-add-video']) $(id).addEventListener('change', async (event) => { const input = event.currentTarget; try { if (input.files[0]) await uploadMedia(input.files[0]); } catch (issue) { message(issue.message); } finally { input.value = ''; } });
let videoLinkContext = null;
function addVideoLink(replacement = null) {
  videoLinkContext = { replacement, targetSlide: current() };
  $('video-link-url').value = replacement?.url || ''; $('video-link-error').textContent = '';
  $('video-link-dialog').showModal(); $('video-link-url').focus();
}
$('video-link-cancel').addEventListener('click', () => $('video-link-dialog').close());
$('video-link-form').addEventListener('submit', async (event) => {
  event.preventDefault(); const { replacement, targetSlide } = videoLinkContext;
  const button = event.currentTarget.querySelector('[type=submit]'); button.disabled = true;
  try {
    const result = await api('/aag/api/assets/video-link', 'POST', { url: $('video-link-url').value });
    if (targetSlide !== current()) throw new Error('Слайд изменился. Повторите добавление видео.');
    if (replacement) { Object.assign(replacement, result.video); delete replacement.assetId; }
    else { const elements = ensureElements(); if (elements.length >= 40) throw new Error('На слайде может быть не более 40 элементов.'); const element = window.editorSlideTools.createElement('video'); delete element.assetId; Object.assign(element, result.video); elements.push(element); selectedElement = elements.length - 1; }
    changed(); render(); $('video-link-dialog').close(); message('Видео по ссылке добавлено.');
  } catch (issue) { $('video-link-error').textContent = issue.message; }
  finally { button.disabled = false; }
});
$('add-video-link').addEventListener('click', () => addVideoLink());
$('question-add-video-link').addEventListener('click', () => addVideoLink());
$('duplicate-slide').addEventListener('click', () => { if (material.slides.length >= 150) return; material.slides.splice(selected + 1, 0, window.editorSlideTools.duplicateSlide(current())); selected++; selectedElement = -1; changed(); render(); });
$('import-file').addEventListener('change', async (event) => {
  const input = event.currentTarget; const file = input.files?.[0]; if (!file) return;
  if (file.size > 50 * 1024 * 1024) { message('Файл больше 50 МБ.'); input.value = ''; return; }
  $('save-status').textContent = 'Обработка презентации…'; message('Преобразуем слайды. Это может занять некоторое время.');
  try {
    const type = file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
    const response = await fetch('/aag/api/imports', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': type, 'x-file-name': encodeURIComponent(file.name), 'x-csrf-token': csrf }, body: file });
    const result = await response.json(); if (!response.ok) throw new Error(result.error ?? 'Не удалось загрузить презентацию.');
    if (material.slides.length + result.imported.slideCount > 150) throw new Error('В материале может быть не более 150 слайдов.');
    selected = material.slides.length; selectedElement = -1; material.slides.push(...result.imported.slides); changed(); render();
    message(`Загружено ${result.imported.slideCount} слайдов. Проверьте внешний вид и сохраните материал.`);
  } catch (issue) { changed(); message(issue.message); } finally { input.value = ''; }
});
$('move-up').addEventListener('click', () => { if (selected > 0) { [material.slides[selected - 1], material.slides[selected]] = [material.slides[selected], material.slides[selected - 1]]; selected--; changed(); render(); } });
$('move-down').addEventListener('click', () => { if (selected < material.slides.length - 1) { [material.slides[selected + 1], material.slides[selected]] = [material.slides[selected], material.slides[selected + 1]]; selected++; changed(); render(); } });
for (const [id, direction] of [['layer-back', 'backward'], ['layer-front', 'forward']]) $(id).addEventListener('click', () => { const elements = current().elements; if (!elements || selectedElement < 0) return; const target = selectedElement + (direction === 'forward' ? 1 : -1); if (target < 0 || target >= elements.length) return; current().elements = window.editorSlideTools.moveElement(elements, selectedElement, direction); selectedElement = target; changed(); render(); });
$('align-objects').addEventListener('change', (event) => {
  if (selectedElements.length >= 2 && event.target.value) {
    current().elements = window.editorSlideTools.alignElements(current().elements, selectedElements, event.target.value);
    changed(); renderCanvas();
  }
  event.target.value = '';
});
$('question-up').addEventListener('click', () => { if (selected > 0) { [material.slides[selected - 1], material.slides[selected]] = [material.slides[selected], material.slides[selected - 1]]; selected--; changed(); render(); } });
$('question-down').addEventListener('click', () => { if (selected < material.slides.length - 1) { [material.slides[selected + 1], material.slides[selected]] = [material.slides[selected], material.slides[selected + 1]]; selected++; changed(); render(); } });
$('delete-slide').addEventListener('click', () => { if (material.slides.length > 1) { material.slides.splice(selected, 1); selected = Math.min(selected, material.slides.length - 1); selectedElement = -1; changed(); render(); } });
$('save-button').addEventListener('click', async () => { try { await save(); } catch (issue) { message(issue.message); } });
$('conduct-button').addEventListener('click', async () => { try { await save(); location.href = `./host.html?material=${materialId}`; } catch (issue) { message(issue.message); } });
$('login-form').addEventListener('submit', async (event) => { event.preventDefault(); const form = event.currentTarget; try { const result = await api('/aag/api/auth/login', 'POST', Object.fromEntries(new FormData(form))); csrf = result.csrfToken; form.reset(); await load(); } catch (issue) { message(issue.message); } });
api('/aag/api/auth/me').then(async (result) => { csrf = result.csrfToken; await load(); }).catch(() => { $('login-panel').hidden = false; });
