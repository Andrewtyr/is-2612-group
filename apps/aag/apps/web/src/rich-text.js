// A small, plain-data text model. The same runs are rendered in editor and playback.
window.aagRichText = (() => {
  const keys = ['bold', 'italic', 'underline', 'color', 'fontSize', 'fontFamily'];
  const equal = (a, b) => keys.every((key) => a[key] === b[key]);
  const fromChars = (chars) => {
    const runs = [];
    for (const char of chars) {
      const style = Object.fromEntries(keys.filter((key) => char[key] !== undefined).map((key) => [key, char[key]]));
      const last = runs.at(-1);
      if (last && equal(last, style)) last.text += char.text;
      else runs.push({ text: char.text, ...style });
    }
    return runs;
  };
  const toChars = (element) => (element.runs?.length ? element.runs : [{ text: element.text || '' }])
    .flatMap((run) => run.text.split('').map((text) => ({ text, ...Object.fromEntries(keys.filter((key) => run[key] !== undefined).map((key) => [key, run[key]])) })));
  const update = (element, chars) => {
    element.text = chars.map((char) => char.text).join('');
    element.runs = fromChars(chars);
  };
  const format = (element, start, end, property, value) => {
    if (!keys.includes(property)) return;
    const chars = toChars(element);
    if (start < 0 || end > chars.length || start >= end) return;
    for (let index = start; index < end; index++) chars[index][property] = value;
    update(element, chars);
  };
  const replace = (element, nextText) => {
    const chars = toChars(element);
    const previous = chars.map((char) => char.text).join('');
    let start = 0;
    while (start < previous.length && start < nextText.length && previous[start] === nextText[start]) start++;
    let end = 0;
    while (end < previous.length - start && end < nextText.length - start && previous[previous.length - 1 - end] === nextText[nextText.length - 1 - end]) end++;
    const inherited = chars[Math.min(start, chars.length - 1)] || {};
    const inserted = nextText.slice(start, nextText.length - end).split('').map((text) => ({ ...inherited, text }));
    update(element, [...chars.slice(0, start), ...inserted, ...chars.slice(chars.length - end)]);
  };
  return { format, replace };
})();
