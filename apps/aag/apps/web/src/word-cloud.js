window.layoutWordCloud = function layoutWordCloud(values) {
  const words = [...values]
    .filter((item) => item && typeof item.text === 'string' && item.text.trim() && Number(item.count) > 0)
    .sort((a, b) => b.count - a.count || a.text.localeCompare(b.text, 'ru'))
    .slice(0, 40);
  const distinct = words.length;
  if (!distinct) return [];
  const biggestCount = Math.max(1, words[0].count);
  // One or two words are highly visible; with 40 words everything gets smaller.
  // Frequency remains relative to the most frequent word, not to the audience size.
  const baseSize = 82 / Math.pow(distinct, 0.32);
  return words.map((item) => {
      const popularity = Math.sqrt(Math.max(0, item.count) / biggestCount);
      return {
        text: item.text.trim(),
        count: item.count,
        fontSize: Math.max(16, Math.min(82, Math.round(baseSize * (0.62 + 0.38 * popularity)))),
      };
    });
};

window.renderWordCloud = function renderWordCloud(values) {
  const cloud = document.createElement('div');
  cloud.className = 'cloud-map';
  cloud.setAttribute('aria-label', 'Облако ответов участников');
  const words = document.createElement('div');
  words.className = 'cloud-words';
  for (const [index, item] of window.layoutWordCloud(values).entries()) {
    const word = document.createElement('span');
    word.className = `cloud-word${index === 0 ? ' cloud-word-center' : ''}`;
    word.textContent = item.text;
    word.title = `${item.text}: ${item.count}`;
    word.style.setProperty('--cloud-size', `${item.fontSize}px`);
    words.append(word);
  }
  cloud.append(words);
  if (values.length > 40) {
    const more = document.createElement('small');
    more.className = 'cloud-more';
    more.textContent = `Показаны 40 самых частых ответов из ${values.length}`;
    cloud.append(more);
  }
  return cloud;
};
