window.aagFonts = ['Manrope', 'Inter', 'Montserrat', 'Roboto', 'Open Sans', 'PT Sans', 'PT Serif', 'Noto Sans', 'Noto Serif', 'Oswald', 'Ubuntu', 'Arial', 'Verdana', 'Georgia', 'Times New Roman', 'Courier New'];
window.aagShapeCatalog = [
  ['rectangle', 'Прямоугольник', '▭'], ['rounded', 'Скруглённый', '▢'], ['ellipse', 'Овал', '◯'],
  ['triangle', 'Треугольник', '△'], ['diamond', 'Ромб', '◇'], ['pentagon', 'Пятиугольник', '⬠'],
  ['hexagon', 'Шестиугольник', '⬡'], ['right-arrow', 'Стрелка вправо', '➜'], ['left-arrow', 'Стрелка влево', '⬅'],
  ['chevron', 'Шеврон', '❯'], ['star', 'Звезда', '☆'], ['heart', 'Сердце', '♡'],
  ['parallelogram', 'Параллелограмм', '▱'], ['trapezoid', 'Трапеция', '⏢'], ['line', 'Линия', '╱'],
];
const shapeClips = {
  triangle: 'polygon(50% 0,100% 100%,0 100%)', diamond: 'polygon(50% 0,100% 50%,50% 100%,0 50%)',
  pentagon: 'polygon(50% 0,100% 38%,81% 100%,19% 100%,0 38%)', hexagon: 'polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)',
  'right-arrow': 'polygon(0 25%,62% 25%,62% 0,100% 50%,62% 100%,62% 75%,0 75%)',
  'left-arrow': 'polygon(38% 0,38% 25%,100% 25%,100% 75%,38% 75%,38% 100%,0 50%)',
  chevron: 'polygon(0 0,65% 0,100% 50%,65% 100%,0 100%,35% 50%)',
  star: 'polygon(50% 0,61% 35%,98% 35%,68% 57%,79% 94%,50% 72%,21% 94%,32% 57%,2% 35%,39% 35%)',
  heart: 'polygon(50% 17%,62% 3%,78% 0,94% 10%,100% 28%,95% 47%,50% 100%,5% 47%,0 28%,6% 10%,22% 0,38% 3%)',
  parallelogram: 'polygon(24% 0,100% 0,76% 100%,0 100%)', trapezoid: 'polygon(25% 0,75% 0,100% 100%,0 100%)',
  line: 'polygon(0 47%,100% 47%,100% 53%,0 53%)',
};
const fontFallback = (name) => ['PT Serif', 'Noto Serif', 'Georgia', 'Times New Roman'].includes(name) ? 'serif' : name === 'Courier New' ? 'monospace' : 'sans-serif';
window.applyTextStyles = (root, slide) => {
  root.style.containerType = 'inline-size';
  for (const [key, selector] of Object.entries({ title: ':scope > h1, :scope > h2', body: ':scope > p', options: ':scope > ol, :scope > ul' })) {
    const style = slide.textStyles?.[key];
    for (const element of root.querySelectorAll(selector)) {
      element.style.fontFamily = style ? `"${style.fontFamily}", ${fontFallback(style.fontFamily)}` : '';
      element.style.fontSize = style ? `${style.fontSize / 16}cqw` : '';
      element.style.fontWeight = style ? style.bold ? '700' : '400' : '';
      element.style.fontStyle = style?.italic ? 'italic' : '';
      element.style.textDecoration = style?.underline ? 'underline' : '';
      if (style?.strike) element.style.textDecoration = `${style.underline ? 'underline ' : ''}line-through`;
      element.style.lineHeight = style?.lineHeight || '';
      element.style.textAlign = style?.align || '';
      element.style.color = style?.color || '';
    }
  }
};
window.renderSlideElements = function renderSlideElements(slide, { editable = false, playback = false, selectedIndex = -1, selectedIndexes = [], onSelect = () => {}, onChange = () => {}, backgroundSrc, aspectRatio = '16:9' } = {}) {
  const surface = document.createElement('div'); surface.className = 'element-slide';
  surface.dataset.design = slide.design || 'academy';
  surface.style.aspectRatio = aspectRatio === '4:3' ? '4 / 3' : '16 / 9';
  if (slide.background) surface.style.background = slide.background;
  if (slide.type === 'imported') {
    surface.classList.add('imported-element-slide');
    const background = document.createElement('img');
    background.className = 'imported-slide imported-background';
    background.alt = slide.title;
    if (backgroundSrc !== '') background.src = backgroundSrc ?? `/aag/api/imports/${slide.importId}/pages/${slide.page}`;
    surface.append(background);
  }
  (slide.elements ?? []).forEach((element, index) => {
    const object = document.createElement('div');
    object.className = `slide-object slide-object-${element.type}${editable && (index === selectedIndex || selectedIndexes.includes(index)) ? ' selected' : ''}`;
    const position = () => { for (const key of ['x', 'y']) object.style[key === 'x' ? 'left' : 'top'] = `${element[key]}%`; for (const key of ['w', 'h']) object.style[key === 'w' ? 'width' : 'height'] = `${element[key]}%`; };
    position();
    if (element.rotation) object.style.transform = `rotate(${element.rotation}deg)`;
    if (element.type === 'shape') { const fill = document.createElement('span'); fill.className = 'slide-shape-fill'; fill.style.backgroundColor = element.color; if (element.shape === 'ellipse') fill.style.borderRadius = '50%'; else if (element.shape === 'rounded') fill.style.borderRadius = '16%'; else if (shapeClips[element.shape]) fill.style.clipPath = shapeClips[element.shape]; object.append(fill); }
    else if (element.type === 'table') {
      const table = document.createElement('table'); table.className = 'slide-data-table';
      for (const [rowIndex, row] of element.cells.entries()) {
        const tr = document.createElement('tr');
        for (const value of row) { const cell = document.createElement(rowIndex === 0 ? 'th' : 'td'); cell.textContent = value; tr.append(cell); }
        table.append(tr);
      }
      object.append(table);
    } else if (element.type === 'chart') {
      const chart = document.createElement('div'); chart.className = `slide-data-chart chart-${element.chartType}`;
      const max = Math.max(1, ...element.values);
      if (element.chartType === 'pie') {
        const total = element.values.reduce((sum, value) => sum + value, 0) || 1;
        const colors = ['#7b60d4', '#28a8ad', '#f0a94f', '#e6789c', '#75ad71', '#7192d5'];
        let progress = 0;
        const segments = element.values.map((value, index) => { const start = progress; progress += value / total * 100; return `${colors[index]} ${start}% ${progress}%`; });
        const pie = document.createElement('div'); pie.className = 'slide-chart-pie'; pie.style.background = `conic-gradient(${segments.join(',')})`; chart.append(pie);
      }
      const legend = document.createElement('div'); legend.className = 'slide-chart-legend';
      element.labels.forEach((label, index) => {
        const item = document.createElement('div'); item.className = 'slide-chart-item';
        if (element.chartType !== 'pie') { const bar = document.createElement('span'); bar.className = 'slide-chart-bar'; bar.style.setProperty('--bar-fill', `${element.values[index] / max * 100}%`); item.append(bar); }
        const caption = document.createElement('span'); caption.textContent = `${label} · ${element.values[index]}`; item.append(caption); legend.append(item);
      });
      chart.append(legend); object.append(chart);
    }
    else if (element.type === 'image') {
      const image = document.createElement('img'); image.alt = 'Изображение слайда'; image.dataset.assetId = element.assetId; image.src = `/aag/api/assets/${element.assetId}`; image.style.objectFit = element.fit || 'contain'; image.style.objectPosition = `${element.focalX ?? 50}% ${element.focalY ?? 50}%`; object.append(image);
    } else if (element.type === 'video') {
      if (editable || !playback) { const placeholder = document.createElement('div'); placeholder.className = 'video-placeholder'; placeholder.textContent = `▶ ${element.provider ? 'Видео по ссылке' : 'Видео'}${!editable ? ' · на экране аудитории' : ''}`; object.append(placeholder); }
      else if (element.assetId) {
        const video = document.createElement('video'); video.src = `/aag/api/assets/${element.assetId}`; video.controls = true; video.preload = 'metadata'; video.playsInline = true; video.autoplay = !!element.autoplay; video.muted = element.muted ?? true; video.loop = !!element.loop; video.style.objectFit = element.fit || 'contain'; video.style.objectPosition = `${element.focalX ?? 50}% ${element.focalY ?? 50}%`;
        video.addEventListener('loadedmetadata', () => { if (element.startTime && element.startTime < video.duration) video.currentTime = element.startTime; }); object.append(video);
      } else {
        const url = new URL(element.url);
        if (element.provider === 'youtube') { url.searchParams.set('autoplay', element.autoplay ? '1' : '0'); url.searchParams.set('mute', element.muted ? '1' : '0'); url.searchParams.set('start', String(element.startTime || 0)); url.searchParams.set('enablejsapi', '1'); if (element.loop) { url.searchParams.set('loop', '1'); url.searchParams.set('playlist', url.pathname.split('/').pop()); } }
        else if (element.provider === 'rutube') { url.searchParams.set('t', String(element.startTime || 0)); if (element.autoplay) url.searchParams.set('autoplay', '1'); }
        else if (element.autoplay) url.searchParams.set('autoplay', '1');
        const frame = document.createElement('iframe'); frame.src = url.toString(); frame.title = 'Видео слайда'; frame.allow = 'autoplay; fullscreen; encrypted-media; picture-in-picture'; frame.allowFullscreen = true; frame.referrerPolicy = 'strict-origin-when-cross-origin'; frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation'); object.append(frame);
      }
    } else {
      const textContent = document.createElement('div');
      textContent.className = 'slide-object-text-content';
      if (element.runs?.length) {
        for (const run of element.runs) {
          const span = document.createElement('span');
          span.textContent = run.text;
          if (run.bold !== undefined) span.style.fontWeight = run.bold ? '700' : '400';
          if (run.italic !== undefined) span.style.fontStyle = run.italic ? 'italic' : 'normal';
          if (run.underline !== undefined) span.style.textDecoration = run.underline ? 'underline' : 'none';
          if (run.color) span.style.color = run.color;
          if (run.fontSize) span.style.fontSize = `${run.fontSize / 16}cqw`;
          if (run.fontFamily) span.style.fontFamily = `"${run.fontFamily}", ${fontFallback(run.fontFamily)}`;
          textContent.append(span);
        }
      } else textContent.textContent = element.text;
      object.append(textContent);
      object.style.color = element.color;
      object.style.fontSize = `${element.fontSize / 16}cqw`;
      object.style.fontFamily = `"${element.fontFamily || 'Manrope'}", ${fontFallback(element.fontFamily)}`;
      object.style.fontWeight = element.bold ? '700' : '400';
      object.style.fontStyle = element.italic ? 'italic' : 'normal';
      object.style.textDecoration = [element.underline ? 'underline' : '', element.strike ? 'line-through' : ''].filter(Boolean).join(' ') || 'none';
      object.style.lineHeight = element.lineHeight || '';
      object.style.textAlign = element.align;
    }
    if (editable) {
      object.tabIndex = 0;
      object.setAttribute('aria-label', `Элемент ${index + 1}: ${element.type === 'text' ? element.text : element.type === 'image' ? 'изображение' : element.type === 'video' ? 'видео' : element.type === 'table' ? 'таблица' : element.type === 'chart' ? 'диаграмма' : 'фигура'}`);
      object.addEventListener('click', (event) => { if (event.detail === 0) onSelect(index, event); });
      if (element.type === 'text') {
        const content = object.querySelector('.slide-object-text-content');
        content.title = 'Нажмите, чтобы изменить текст';
        content.setAttribute('aria-label', 'Текст слайда: нажмите для редактирования');
        content.addEventListener('pointerdown', (event) => { if (!event.altKey) content.contentEditable = 'true'; });
        content.addEventListener('click', () => { content.contentEditable = 'true'; content.focus(); });
        const insertPlainText = (value) => {
          const selection = window.getSelection();
          if (!selection?.rangeCount) return;
          const range = selection.getRangeAt(0);
          range.deleteContents();
          const text = document.createTextNode(value);
          range.insertNode(text);
          range.setStartAfter(text); range.collapse(true);
          selection.removeAllRanges(); selection.addRange(range);
        };
        content.addEventListener('keydown', (event) => {
          if (event.key === 'Escape') { event.preventDefault(); content.textContent = element.text; content.blur(); }
          else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); content.blur(); }
          else if (event.key === 'Enter') { event.preventDefault(); insertPlainText('\n'); }
        });
        content.addEventListener('paste', (event) => { event.preventDefault(); insertPlainText(event.clipboardData.getData('text/plain')); });
        content.addEventListener('blur', () => {
          if (content.contentEditable !== 'true') return;
          content.contentEditable = 'false';
          const value = (content.innerText ?? content.textContent).replace(/\r/g, '').trim();
          if (value.length > 1000) { content.textContent = element.text; return; }
          if (value !== element.text) {
            if (element.runs?.length && window.aagRichText) { window.aagRichText.replace(element, value); if (!element.runs.length) delete element.runs; }
            else { element.text = value; delete element.runs; }
            onChange();
          }
        });
        const drag = document.createElement('span'); drag.className = 'slide-object-drag-handle'; drag.dataset.drag = 'true'; drag.title = 'Переместить текст'; drag.setAttribute('aria-label', 'Переместить текст'); object.append(drag);
      }
      for (const corner of ['nw', 'ne', 'sw', 'se']) { const handle = document.createElement('span'); handle.className = `resize-handle resize-${corner}`; handle.dataset.corner = corner; handle.setAttribute('aria-label', 'Изменить размер'); object.append(handle); }
      object.addEventListener('pointerdown', (event) => {
        if (element.type === 'text' && event.target.closest?.('.slide-object-text-content') && !event.altKey) { onSelect(index, event); return; }
        if (element.type === 'text') object.querySelector('.slide-object-text-content').blur();
        event.preventDefault(); object.focus({ preventScroll: true });
        const activeIndexes = onSelect(index, event) || [index];
        const corner = event.target.dataset?.corner;
        const startX = event.clientX, startY = event.clientY;
        const start = { x: element.x, y: element.y, w: element.w, h: element.h };
        const groupStart = !corner && activeIndexes.length > 1 && activeIndexes.includes(index)
          ? activeIndexes.map((itemIndex) => ({ index: itemIndex, x: slide.elements[itemIndex].x, y: slide.elements[itemIndex].y, w: slide.elements[itemIndex].w, h: slide.elements[itemIndex].h })) : [];
        let moved = false;
        object.setPointerCapture(event.pointerId);
        const move = (next) => {
          moved = true;
          const rect = surface.getBoundingClientRect();
          const dx = (next.clientX - startX) * 100 / rect.width;
          const dy = (next.clientY - startY) * 100 / rect.height;
          if (corner) {
            Object.assign(element, window.editorSlideTools.resizeElement(start, dx, dy, corner, ['image', 'video'].includes(element.type) && element.lockAspect !== false && !next.shiftKey));
          } else if (groupStart.length) {
            const minX = Math.min(...groupStart.map((item) => item.x));
            const minY = Math.min(...groupStart.map((item) => item.y));
            const maxRight = Math.max(...groupStart.map((item) => item.x + item.w));
            const maxBottom = Math.max(...groupStart.map((item) => item.y + item.h));
            const step = surface.closest('#canvas')?.classList.contains('editor-grid') ? 5 : 1;
            const moveX = Math.max(-minX, Math.min(100 - maxRight, Math.round(dx / step) * step));
            const moveY = Math.max(-minY, Math.min(100 - maxBottom, Math.round(dy / step) * step));
            const objects = surface.querySelectorAll(':scope > .slide-object');
            for (const item of groupStart) {
              slide.elements[item.index].x = item.x + moveX; slide.elements[item.index].y = item.y + moveY;
              objects[item.index].style.left = `${slide.elements[item.index].x}%`;
              objects[item.index].style.top = `${slide.elements[item.index].y}%`;
            }
          } else {
            const step = surface.closest('#canvas')?.classList.contains('editor-grid') ? 5 : 1;
            element.x = Math.max(0, Math.min(100 - element.w, Math.round((start.x + dx) / step) * step));
            element.y = Math.max(0, Math.min(100 - element.h, Math.round((start.y + dy) / step) * step));
          }
          position();
        };
        const finish = () => { object.removeEventListener('pointermove', move); object.removeEventListener('pointerup', finish); object.removeEventListener('pointercancel', finish); if (moved) onChange(); };
        object.addEventListener('pointermove', move);
        object.addEventListener('pointerup', finish);
        object.addEventListener('pointercancel', finish);
      });
      object.addEventListener('keydown', (event) => { if (event.target !== object) return; const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key]; if (!delta) return; event.preventDefault(); element.x = Math.max(0, Math.min(100 - element.w, element.x + delta[0] * (event.shiftKey ? 5 : 1))); element.y = Math.max(0, Math.min(100 - element.h, element.y + delta[1] * (event.shiftKey ? 5 : 1))); position(); onChange(); });
    }
    surface.append(object);
  });
  return surface;
};
window.renderQuestionOverlay = function renderQuestionOverlay(slide, options = {}) {
  const indexes = (slide.elements ?? []).map((element, index) => ['text', 'shape'].includes(element.type) ? index : -1).filter((index) => index >= 0);
  const overlay = document.createElement('div'); overlay.className = 'question-slide-overlay';
  overlay.append(window.renderSlideElements({ elements: indexes.map((index) => slide.elements[index]) }, {
    ...options,
    selectedIndex: indexes.indexOf(options.selectedIndex),
    onSelect: (index) => options.onSelect?.(indexes[index]),
  }));
  return overlay;
};
