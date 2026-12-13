window.editorSlideTools = {
  designs: [
    ['academy', 'Академия'], ['aurora', 'Сияние'], ['midnight', 'Полночь'], ['paper', 'Бумага'],
    ['ocean', 'Океан'], ['sunset', 'Закат'], ['forest', 'Лес'], ['minimal', 'Минимализм'],
  ],
  designInk(design) { return ['paper', 'minimal'].includes(design) ? '#163247' : '#ffffff'; },
  fitSlideWidth(width, height, aspectRatio = '16:9') {
    if (width <= 0 || height <= 0) return 0;
    const ratio = aspectRatio === '4:3' ? 4 / 3 : 16 / 9;
    return Math.max(1, Math.min(1200, width, height * ratio));
  },
  templates: [
    ['title', 'Титульный слайд'], ['title-content', 'Заголовок и объект'], ['section', 'Заголовок раздела'],
    ['two-objects', 'Два объекта'], ['comparison', 'Сравнение'], ['title-only', 'Только заголовок'],
    ['blank', 'Пустой слайд'], ['object-caption', 'Объект с подписью'], ['image-caption', 'Рисунок с подписью'],
    ['two-columns', 'Две колонки'], ['quote', 'Цитата'], ['summary', 'Итоги'],
  ],
  createTemplateSlide(template, design = 'academy') {
    const text = (value, x, y, w, h, fontSize = 32, bold = false, color, align = 'left') => ({
      id: crypto.randomUUID(), type: 'text', text: value, x, y, w, h, fontFamily: 'Manrope', fontSize, bold, color: color || window.editorSlideTools.designInk(design), align,
    });
    const templates = {
      title: { type: 'cover', title: 'Название презентации', elements: [text('НАЗВАНИЕ ПРЕЗЕНТАЦИИ', 10, 28, 80, 20, 54, true), text('Подзаголовок и имя автора', 10, 55, 75, 12, 27)] },
      'title-content': { type: 'content', title: 'Заголовок и объект', bullets: [], elements: [text('Заголовок слайда', 9, 9, 82, 13, 42, true), text('Нажмите здесь и добавьте текст или объект', 10, 34, 80, 46, 28)] },
      section: { type: 'content', title: 'Новый раздел', bullets: [], elements: [text('01', 10, 15, 16, 20, 64, true), text('Новый раздел', 10, 49, 78, 20, 54, true)] },
      'two-objects': { type: 'content', title: 'Два объекта', bullets: [], elements: [text('Заголовок слайда', 9, 9, 82, 13, 42, true), text('Первый объект или текст', 9, 33, 38, 45, 28), text('Второй объект или текст', 53, 33, 38, 45, 28)] },
      comparison: { type: 'content', title: 'Сравнение', bullets: [], elements: [text('Заголовок сравнения', 9, 9, 82, 13, 42, true), text('Первый вариант', 9, 31, 38, 9, 26, true), text('Второй вариант', 53, 31, 38, 9, 26, true), text('Аргументы первого варианта', 9, 45, 38, 36, 25), text('Аргументы второго варианта', 53, 45, 38, 36, 25)] },
      'title-only': { type: 'content', title: 'Заголовок слайда', bullets: [], elements: [text('Заголовок слайда', 8, 8, 84, 15, 42, true)] },
      blank: { type: 'content', title: 'Пустой слайд', bullets: [], elements: [] },
      'object-caption': { type: 'content', title: 'Объект с подписью', bullets: [], elements: [text('Заголовок слайда', 9, 9, 82, 13, 42, true), text('Место для объекта', 9, 35, 54, 43, 28), text('Подпись к объекту', 69, 41, 22, 29, 25)] },
      'two-columns': { type: 'content', title: 'Две колонки', bullets: [], elements: [text('Заголовок слайда', 9, 9, 82, 13, 42, true), text('Первая мысль\nДобавьте текст', 9, 34, 38, 44, 28), text('Вторая мысль\nДобавьте текст', 53, 34, 38, 44, 28)] },
      quote: { type: 'content', title: 'Цитата', bullets: [], elements: [text('«', 9, 19, 9, 10, 60, true), text('Главная мысль, которую важно запомнить', 17, 34, 70, 32, 40, true), text('Автор или источник', 17, 76, 65, 10, 22)] },
      'image-caption': { type: 'content', title: 'Фото и подпись', bullets: [], elements: [text('Заголовок слайда', 9, 9, 82, 13, 42, true), text('Место для изображения', 9, 35, 47, 43, 28), text('Подпись к изображению\nКлючевой факт', 62, 39, 29, 34, 26)] },
      summary: { type: 'closing', title: 'Итоги', bullets: [], elements: [text('Главное за сегодня', 8, 9, 84, 16, 45, true), text('1. Первый вывод\n2. Второй вывод\n3. Что делать дальше', 11, 34, 78, 45, 28)] },
    };
    if (!templates[template]) throw new Error('Неизвестный макет слайда.');
    return { ...templates[template], design };
  },
  repairLegacyTemplateSlide(slide) {
    const elements = slide.elements;
    if (!Array.isArray(elements)) return false;
    const find = (type, x, y, w, h) => elements.find((item) => item.type === type && item.x === x && item.y === y && item.w === w && item.h === h);
    const decorative = [
      [slide.type === 'cover', [10, 74, 25, 5], [[10, 28, 80, 20], [10, 55, 75, 12]]],
      [slide.type === 'content', [10, 40, 14, 5], [[10, 15, 16, 20], [10, 49, 78, 20]]],
      [slide.type === 'closing', [8, 83, 24, 5], [[8, 9, 84, 16], [11, 34, 78, 45]]],
    ];
    for (const [validType, geometry, texts] of decorative) {
      if (!validType) continue;
      const accent = find('shape', ...geometry);
      if (accent && texts.every((position) => find('text', ...position))) {
        slide.elements = elements.filter((item) => item !== accent);
        return true;
      }
    }
    if (slide.type !== 'content') return false;
    const divider = find('shape', 48, 30, 5, 53);
    const left = find('text', 8, 32, 37, 44);
    const right = find('text', 55, 32, 37, 44);
    if (divider && left && right) {
      slide.elements = elements.filter((item) => item !== divider);
      Object.assign(left, { x: 9, y: 34, w: 38, h: 44 });
      Object.assign(right, { x: 53, y: 34, w: 38, h: 44 });
      return true;
    }
    const background = find('shape', 9, 29, 82, 57);
    const caption = find('text', 16, 49, 68, 18);
    if (background && caption) {
      slide.elements = elements.filter((item) => item !== background);
      Object.assign(caption, { x: 10, y: 34, w: 80, h: 46, align: 'left' });
      return true;
    }
    const imageBlock = find('shape', 8, 28, 48, 57);
    const imageText = find('text', 12, 48, 40, 18);
    if (imageBlock && imageText) {
      slide.elements = elements.filter((item) => item !== imageBlock);
      Object.assign(imageText, { x: 9, y: 35, w: 47, h: 43, align: 'left' });
      return true;
    }
    return false;
  },
  reorderSlide(slides, from, to) {
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 || from >= slides.length || to >= slides.length) throw new Error('Недопустимый порядок слайдов.');
    const next = [...slides];
    next.splice(to, 0, next.splice(from, 1)[0]);
    return { slides: next, index: to };
  },
  alignElements(elements, indexes, mode) {
    const selected = indexes.map((index) => elements[index]).filter(Boolean);
    if (selected.length < 2) return elements.map((item) => ({ ...item }));
    const left = Math.min(...selected.map((item) => item.x));
    const top = Math.min(...selected.map((item) => item.y));
    const right = Math.max(...selected.map((item) => item.x + item.w));
    const bottom = Math.max(...selected.map((item) => item.y + item.h));
    return elements.map((item, index) => {
      if (!indexes.includes(index)) return { ...item };
      const position = { left: { x: left }, center: { x: (left + right - item.w) / 2 }, right: { x: right - item.w }, top: { y: top }, middle: { y: (top + bottom - item.h) / 2 }, bottom: { y: bottom - item.h } }[mode];
      if (!position) throw new Error('Неизвестный способ выравнивания.');
      return { ...item, ...position };
    });
  },
  updateSelection(indexes, index, additive) {
    if (!additive && indexes.length > 1 && indexes.includes(index)) return [...indexes];
    if (!additive) return [index];
    return indexes.includes(index) ? indexes.filter((item) => item !== index) : [...indexes, index];
  },
  resizeElement(start, dx, dy, corner, lockAspect) {
    const west = corner.includes('w'), north = corner.includes('n');
    const maxW = west ? start.x + start.w : 100 - start.x;
    const maxH = north ? start.y + start.h : 100 - start.y;
    let w = Math.max(5, start.w + (west ? -dx : dx));
    let h = Math.max(5, start.h + (north ? -dy : dy));
    if (lockAspect) {
      const sx = w / start.w, sy = h / start.h;
      const scale = Math.min(Math.max(5 / start.w, 5 / start.h, Math.abs(sx - 1) > Math.abs(sy - 1) ? sx : sy), maxW / start.w, maxH / start.h);
      w = start.w * scale; h = start.h * scale;
    } else { w = Math.min(maxW, w); h = Math.min(maxH, h); }
    return { x: west ? start.x + start.w - w : start.x, y: north ? start.y + start.h - h : start.y, w, h };
  },
  insertQuestion(slides, selectedIndex, presentationAnchor, question) {
    const questionTypes = ['quiz', 'multi-quiz', 'poll', 'scale', 'text', 'word-cloud'];
    const anchor = questionTypes.includes(slides[selectedIndex]?.type) ? selectedIndex : Math.min(presentationAnchor, slides.length - 1);
    const next = [...slides];
    next.splice(anchor + 1, 0, question);
    return { slides: next, index: anchor + 1 };
  },
  duplicateSlide(slide) {
    const copy = structuredClone(slide);
    for (const element of copy.elements ?? []) element.id = crypto.randomUUID();
    return copy;
  },
  pasteElement(element) {
    const copy = structuredClone(element);
    copy.id = crypto.randomUUID();
    copy.x = Math.min(100 - copy.w, copy.x + 3);
    copy.y = Math.min(100 - copy.h, copy.y + 3);
    return copy;
  },
  moveElement(elements, index, direction) {
    const next = [...elements];
    const target = index + (direction === 'forward' ? 1 : -1);
    if (target >= 0 && target < next.length) [next[index], next[target]] = [next[target], next[index]];
    return next;
  },
  createElement(type, assetId) {
    const id = crypto.randomUUID();
    if (type === 'text') return { id, type, x: 20, y: 40, w: 55, h: 18, text: 'Новая надпись', color: '#ffffff', fontSize: 32, bold: false, italic: false, align: 'left' };
    if (type === 'shape') return { id, type, shape: 'rectangle', x: 30, y: 55, w: 30, h: 18, color: '#bf9f62' };
    if (type === 'table') return { id, type, x: 12, y: 24, w: 76, h: 54, cells: [['Заголовок 1', 'Заголовок 2'], ['Значение 1', 'Значение 2'], ['Значение 3', 'Значение 4']] };
    if (type === 'chart') return { id, type, x: 15, y: 22, w: 70, h: 58, chartType: 'column', labels: ['Категория А', 'Категория Б', 'Категория В'], values: [4, 7, 5] };
    if (['image', 'video'].includes(type)) return { id, type, x: 20, y: 20, w: 60, h: 60, assetId, fit: 'contain', focalX: 50, focalY: 50, rotation: 0, lockAspect: true, ...(type === 'video' ? { autoplay: false, muted: true, loop: false, startTime: 0 } : {}) };
    throw new Error('Неизвестный тип элемента.');
  },
  setSlideLayout(slide, type) {
    if (!['cover', 'content', 'closing'].includes(type) || !['cover', 'content', 'closing'].includes(slide.type)) throw new Error('Этот макет недоступен.');
    const copy = { ...slide, type };
    if (['content', 'closing'].includes(type)) copy.bullets = copy.bullets || [];
    else delete copy.bullets;
    return copy;
  },
};
