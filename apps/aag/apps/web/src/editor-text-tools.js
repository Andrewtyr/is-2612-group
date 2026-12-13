window.editorTextTools = {
  changeCase(value, mode) {
    return mode === 'upper' ? value.toLocaleUpperCase('ru-RU') : mode === 'lower' ? value.toLocaleLowerCase('ru-RU') : value;
  },
  formatList(value, kind, start = 0, end = value.length) {
    const lines = value.split('\n');
    const prefix = kind === 'number' ? /^\d+[.)]\s+/ : /^•\s+/;
    const firstLine = value.slice(0, Math.max(0, start)).split('\n').length - 1;
    const lastLine = value.slice(0, Math.max(start, end - (end > start ? 1 : 0))).split('\n').length - 1;
    const selected = lines.slice(firstLine, lastLine + 1).filter((line) => line.trim());
    const allFormatted = selected.length > 0 && selected.every((line) => prefix.test(line.trimStart()));
    let number = 0;
    return lines.map((line, index) => {
      if (index < firstLine || index > lastLine) return line;
      const indent = line.match(/^\s*/)[0];
      const clean = line.trimStart().replace(/^(?:•\s+|\d+[.)]\s+)/, '');
      if (!clean.trim()) { number = 0; return line; }
      number++;
      return allFormatted ? `${indent}${clean}` : `${indent}${kind === 'number' ? `${number}.` : '•'} ${clean}`;
    }).join('\n');
  },
};
