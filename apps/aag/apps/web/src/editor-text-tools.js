window.editorTextTools = {
  changeCase(value, mode) {
    return mode === 'upper' ? value.toLocaleUpperCase('ru-RU') : mode === 'lower' ? value.toLocaleLowerCase('ru-RU') : value;
  },
  formatList(value, kind) {
    const lines = value.split('\n');
    const prefix = kind === 'number' ? /^\d+[.)]\s+/ : /^•\s+/;
    const allFormatted = lines.filter((line) => line.trim()).every((line) => prefix.test(line.trimStart()));
    let number = 0;
    return lines.map((line) => {
      const clean = line.trimStart().replace(/^(?:•\s+|\d+[.)]\s+)/, '');
      if (!clean.trim()) return '';
      number++;
      return allFormatted ? clean : `${kind === 'number' ? `${number}.` : '•'} ${clean}`;
    }).join('\n');
  },
};
