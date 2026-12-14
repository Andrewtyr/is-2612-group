window.applySlideAppearance = (root, slide, aspectRatio = '16:9') => {
  root.dataset.design = slide.design || 'academy';
  root.style.aspectRatio = aspectRatio === '4:3' ? '4 / 3' : '16 / 9';
  root.style.backgroundColor = slide.background ?? '';
  root.style.backgroundImage = slide.template ? `linear-gradient(#002a20b8,#002a20c9),url("/aag/api/imports/${slide.template.importId}/pages/${slide.template.page}")` : slide.background ? 'none' : '';
  root.style.backgroundSize = slide.template ? 'cover' : '';
  root.style.backgroundPosition = slide.template ? 'center' : '';
  root.style.backgroundRepeat = slide.template ? 'no-repeat' : '';
};

window.applySlideTextPosition = (root, slide) => {
  root.style.setProperty('--slide-text-offset', `${(slide.textOffsetY ?? 0) * 0.5625}cqw`);
};

window.participantRenderKey = (data) => [
  data.slideIndex,
  data.question?.deadline,
  data.question?.closed,
  data.answered,
  data.question?.published,
  data.event.status,
  data.slide?.type === 'leaderboard' ? JSON.stringify(data.leaderboard) : '',
].join(':');

window.showPointsOnSlide = (slide) => slide.showPoints ?? ['quiz', 'multi-quiz', 'text', 'leaderboard'].includes(slide.type);

window.renderLeaderboardSlide = (people = [], { ratingEnabled = true, showPoints = true, preview = false } = {}) => {
  const panel = document.createElement('div'); panel.className = 'leaderboard-slide';
  if (!ratingEnabled) { panel.textContent = 'Рейтинг выключен в настройках проведения'; return panel; }
  if (preview) { panel.classList.add('leaderboard-preview'); people = [{ place: 1, name: 'Участник 1', points: 300 }, { place: 2, name: 'Участник 2', points: 240 }, { place: 3, name: 'Участник 3', points: 180 }]; }
  if (!people.length) { panel.textContent = 'Пока нет участников'; return panel; }
  people.slice(0, 10).forEach((person) => {
    const row = document.createElement('div'); row.className = 'leaderboard-slide-row';
    const place = document.createElement('b'); place.textContent = String(person.place);
    const name = document.createElement('span'); name.textContent = person.name;
    row.append(place, name);
    if (showPoints) { const points = document.createElement('strong'); points.textContent = `${person.points} баллов`; row.append(points); }
    panel.append(row);
  });
  return panel;
};

window.projectorRenderKey = (data) => JSON.stringify([data.event.slideIndex, data.slide]);
window.projectorTypography = (slide) => {
  const length = (slide.title || '').length;
  const optionLength = (slide.options || slide.bullets || []).reduce((sum, text) => sum + text.length, 0);
  return { title: length > 130 ? 3 : length > 80 ? 3.6 : 4.4, options: optionLength > 900 ? 1.25 : optionLength > 450 ? 1.5 : optionLength > 180 ? 1.8 : 2.2 };
};
