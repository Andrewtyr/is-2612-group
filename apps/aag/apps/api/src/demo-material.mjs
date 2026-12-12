export const demoMaterial = {
  title: 'Демонстрация редактора ААГ',
  audience: 'Проверка возможностей редактора',
  description: 'Пример оформления текста, таблицы, диаграммы и интерактивных вопросов.',
  aspectRatio: '16:9',
  slides: [
    { type: 'cover', title: 'Создавайте свои презентации', eyebrow: 'ААГ ИНТЕРАКТИВ', body: 'Текст, данные и вопросы в одной презентации', design: 'aurora', transition: 'fade', note: 'Демонстрационный материал. Слайды можно свободно изменить.' },
    { type: 'content', title: 'Оформление текста', bullets: [], design: 'paper', transition: 'slide', elements: [
      { type: 'text', x: 8, y: 12, w: 84, h: 16, text: 'Оформление текста', color: '#17251c', fontSize: 56, bold: true, align: 'left' },
      { type: 'text', x: 8, y: 36, w: 84, h: 34, text: 'Выделяйте важные слова разным начертанием и цветом.', runs: [
        { text: 'Выделяйте ' }, { text: 'важные слова', bold: true, color: '#7b46ce' }, { text: ' разным ' }, { text: 'начертанием', italic: true, underline: true }, { text: ' и цветом.' },
      ], color: '#17251c', fontSize: 36, align: 'left' },
    ] },
    { type: 'content', title: 'Таблицы и диаграммы', bullets: [], design: 'ocean', transition: 'fade', elements: [
      { type: 'text', x: 6, y: 7, w: 88, h: 15, text: 'Данные на слайде', color: '#ffffff', fontSize: 48, bold: true, align: 'left' },
      { type: 'table', x: 6, y: 31, w: 42, h: 48, cells: [['Тема', 'Ответы'], ['Текст', '24'], ['Опросы', '31']] },
      { type: 'chart', x: 54, y: 31, w: 40, h: 48, chartType: 'bar', labels: ['Текст', 'Опросы', 'Облако'], values: [24, 31, 18] },
    ] },
    { type: 'quiz', title: 'Какой формат поможет собрать ответы всей группы?', options: ['Интерактивный опрос', 'Обычная картинка', 'Заметки ведущего'], correctIndex: 0, points: 100, speedBonusPercent: 0, timeSeconds: 30, design: 'midnight', transition: 'zoom' },
    { type: 'word-cloud', title: 'Каким словом вы опишете занятие?', timeSeconds: 45, design: 'forest', transition: 'fade', note: 'Ответы участников появляются без перекрытия друг друга.' },
    { type: 'closing', title: 'Спасибо за участие!', body: 'Презентация готова к редактированию', bullets: [], design: 'sunset', transition: 'fade' },
  ],
};
