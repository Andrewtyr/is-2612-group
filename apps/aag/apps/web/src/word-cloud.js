window.layoutWordCloud = function layoutWordCloud(values, { width = 1000, height = 520, measureText } = {}) {
  const words = [...values]
    .filter((item) => item && typeof item.text === 'string' && item.text.trim() && Number(item.count) > 0)
    .sort((a, b) => b.count - a.count || a.text.localeCompare(b.text, 'ru'))
    .slice(0, 40);
  const distinct = words.length;
  if (!distinct) return [];
  const biggestCount = Math.max(1, words[0].count);
  const smallestCount = words[distinct - 1].count;
  const baseSize = 82 / Math.pow(distinct, 0.32);
  const dominance = 1 - 1 / Math.sqrt(biggestCount);
  const smallSize = Math.max(15, baseSize * (0.72 - 0.16 * dominance));
  const largeSize = Math.min(90, baseSize + 50 * dominance);
  const sizes = words.map((item) => {
      const popularity = biggestCount === smallestCount ? 1 : Math.sqrt((item.count - smallestCount) / (biggestCount - smallestCount));
      return {
        text: item.text.trim(),
        count: item.count,
        fontSize: Math.round(biggestCount === smallestCount ? baseSize : smallSize + (largeSize - smallSize) * popularity),
      };
    });
  const edge = 10;
  const measure = measureText ?? ((text, size) => [...text].reduce((sum, char) => sum + size * (/[mwжшщю]/i.test(char) ? 0.8 : /[il1 .,]/i.test(char) ? 0.32 : 0.59), 0));
  const halton = (number, base) => { let value = 0, fraction = 1 / base; while (number) { value += fraction * (number % base); number = Math.floor(number / base); fraction /= base; } return value; };
  const placed = [];
  for (const [index, item] of sizes.entries()) {
    let result;
    for (let size = Math.min(item.fontSize, Math.floor(width * 0.12), Math.floor(height * 0.19)); size >= 14 && !result; size -= 2) {
      const boxWidth = Math.ceil(measure(item.text, size) + size * 0.5);
      const boxHeight = Math.ceil(size * 1.3);
      if (boxWidth <= 0 || boxWidth > width - 2 * edge || boxHeight > height - 2 * edge) continue;
      for (let attempt = 0; attempt < 400; attempt++) {
        const number = attempt + index * 53 + 1;
        const x = edge + boxWidth / 2 + (index === 0 && attempt === 0 ? 0.5 : halton(number, 2)) * (width - 2 * edge - boxWidth);
        const y = edge + boxHeight / 2 + (index === 0 && attempt === 0 ? 0.5 : halton(number, 3)) * (height - 2 * edge - boxHeight);
        if (placed.some((other) => Math.abs(x - other.x) < (boxWidth + other.w) / 2 + 5 && Math.abs(y - other.y) < (boxHeight + other.h) / 2 + 5)) continue;
        result = { ...item, fontSize: size, x: Math.round(x), y: Math.round(y), w: boxWidth, h: boxHeight };
        break;
      }
    }
    if (result) placed.push(result);
  }
  return placed;
};

window.renderWordCloud = function renderWordCloud(values) {
  const cloud = document.createElement('div');
  cloud.className = 'cloud-map';
  cloud.setAttribute('aria-label', 'Облако ответов участников');
  cloud.style.visibility = 'hidden';
  requestAnimationFrame(() => {
    if (!cloud.isConnected) return;
    const rect = cloud.getBoundingClientRect();
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    const measureText = (text, size) => { context.font = `800 ${size}px Manrope,Arial,sans-serif`; return context.measureText(text).width; };
    const placed = window.layoutWordCloud(values, { width: Math.max(100, rect.width), height: Math.max(100, rect.height), measureText });
    for (const [index, item] of placed.entries()) {
      const word = document.createElement('span');
      word.className = `cloud-word${index === 0 ? ' cloud-word-center' : ''}`;
      word.textContent = item.text;
      word.title = `${item.text}: ${item.count}`;
      Object.assign(word.style, { left: `${item.x}px`, top: `${item.y}px`, width: `${item.w}px`, height: `${item.h}px`, fontSize: `${item.fontSize}px` });
      cloud.append(word);
    }
    if (placed.length < values.length) {
      const more = document.createElement('small');
      more.className = 'cloud-more';
      more.textContent = `Показаны ${placed.length} самых частых слов из ${values.length}`;
      cloud.append(more);
    }
    cloud.style.visibility = '';
  });
  return cloud;
};
