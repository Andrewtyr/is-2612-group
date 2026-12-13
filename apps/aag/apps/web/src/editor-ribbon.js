// The ribbon edits the same slide data as the inspector on the right.
const ribbonFont = $('ribbon-font');
window.aagFonts.forEach((font) => ribbonFont.append(new Option(font, font)));

const ribbonDefaults = {
  title: { fontFamily: 'Manrope', fontSize: 64, bold: true },
  body: { fontFamily: 'Manrope', fontSize: 32, bold: false },
  options: { fontFamily: 'Manrope', fontSize: 35, bold: false },
};
const ribbonTextElement = () => current().elements?.[selectedElement]?.type === 'text' ? current().elements[selectedElement] : null;
const ribbonHasBuiltInText = () => current().type !== 'imported' && (isQuestion(current()) || !current().elements?.length);
const ribbonStyle = () => {
  const element = ribbonTextElement();
  if (element) return element;
  if (!ribbonHasBuiltInText()) return null;
  return { ...ribbonDefaults[ribbonTextKey], ...current().textStyles?.[ribbonTextKey] };
};
function updateRibbonStyle(property, value) {
  const element = ribbonTextElement();
  if (element) element[property] = value;
  else {
    if (!ribbonHasBuiltInText()) return;
    current().textStyles ||= {};
    current().textStyles[ribbonTextKey] = { ...ribbonDefaults[ribbonTextKey], ...current().textStyles[ribbonTextKey], [property]: value };
  }
  changed(); renderCanvas(); renderFields(); window.refreshEditorRibbon();
}
window.refreshEditorRibbon = () => {
  const slide = current();
  if (!slide) return;
  const textElement = ribbonTextElement();
  $('ribbon-target').disabled = !ribbonHasBuiltInText() && !textElement;
  $('ribbon-target').querySelector('[value="element"]').disabled = !textElement;
  $('ribbon-target').querySelector('[value="body"]').disabled = !slide.body;
  $('ribbon-target').querySelector('[value="options"]').disabled = !(slide.options?.length || slide.bullets?.length);
  if (ribbonTextKey === 'body' && !slide.body || ribbonTextKey === 'options' && !(slide.options?.length || slide.bullets?.length)) ribbonTextKey = 'title';
  $('ribbon-target').value = textElement ? 'element' : ribbonTextKey;
  const style = ribbonStyle();
  const disabled = !style;
  for (const id of ['ribbon-font', 'ribbon-size', 'ribbon-size-up', 'ribbon-size-down', 'ribbon-bold', 'ribbon-italic', 'ribbon-underline', 'ribbon-align-left', 'ribbon-align-center', 'ribbon-align-right', 'ribbon-text-color']) $(id).disabled = disabled;
  if (style) {
    ribbonFont.value = style.fontFamily || 'Manrope';
    $('ribbon-size').max = textElement ? '72' : '96';
    $('ribbon-size').value = style.fontSize || 32;
    for (const [id, active] of [['ribbon-bold', !!style.bold], ['ribbon-italic', !!style.italic], ['ribbon-underline', !!style.underline], ['ribbon-align-left', (style.align || 'left') === 'left'], ['ribbon-align-center', style.align === 'center'], ['ribbon-align-right', style.align === 'right']]) $(id).setAttribute('aria-pressed', String(active));
    $('ribbon-text-color').value = style.color || '#ffffff';
  }
  $('ribbon-background').value = slide.background || '#006f37';
  $('ribbon-aspect').value = material.aspectRatio || '16:9';
  $('ribbon-reset-text').disabled = !slide.textStyles;
  $('ribbon-reset-background').disabled = !slide.background;
  $('ribbon-transition').value = slide.transition || 'none';
  document.querySelectorAll('.design-swatch').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.design === (slide.design || 'academy'))));
};

for (const [id, label] of window.editorSlideTools.designs) {
  const button = document.createElement('button'); button.type = 'button'; button.className = 'design-swatch'; button.dataset.design = id;
  button.title = `Тема «${label}»`; button.setAttribute('aria-label', button.title);
  const sample = document.createElement('span'); const caption = document.createElement('small'); caption.textContent = label;
  button.append(sample, caption);
  button.addEventListener('click', () => {
    const slides = $('design-all-slides').checked ? material.slides : [current()];
    for (const slide of slides) {
      slide.design = id; delete slide.background;
      for (const element of slide.elements ?? []) if (element.type === 'text' && ['#ffffff', '#17251c', '#163247'].includes(element.color?.toLowerCase())) element.color = window.editorSlideTools.designInk(id);
    }
    changed(); render();
  });
  $('design-gallery').append(button);
}

$('editor-file-button').setAttribute('aria-expanded', 'false');
$('editor-file-button').addEventListener('click', () => { const settings = document.querySelector('.material-settings'); settings.open = !settings.open; $('editor-file-button').setAttribute('aria-expanded', String(settings.open)); });
$('open-question-ribbon').addEventListener('click', () => setTab('interactive'));
$('ribbon-import').addEventListener('click', () => $('import-file').click());
$('ribbon-target').addEventListener('change', (event) => {
  if (event.target.value === 'element') return;
  ribbonTextKey = event.target.value;
  selectedElement = -1;
  renderCanvas(); renderFields();
});
ribbonFont.addEventListener('change', () => updateRibbonStyle('fontFamily', ribbonFont.value));
$('ribbon-size').addEventListener('change', (event) => { if (event.target.checkValidity() && event.target.value) updateRibbonStyle('fontSize', Number(event.target.value)); else window.refreshEditorRibbon(); });
for (const [id, delta] of [['ribbon-size-up', 2], ['ribbon-size-down', -2]]) $(id).addEventListener('click', () => {
  const maximum = ribbonTextElement() ? 72 : 96;
  updateRibbonStyle('fontSize', Math.max(12, Math.min(maximum, (ribbonStyle()?.fontSize || 32) + delta)));
});
for (const [id, property] of [['ribbon-bold', 'bold'], ['ribbon-italic', 'italic'], ['ribbon-underline', 'underline']]) $(id).addEventListener('click', () => updateRibbonStyle(property, !ribbonStyle()?.[property]));
for (const [id, align] of [['ribbon-align-left', 'left'], ['ribbon-align-center', 'center'], ['ribbon-align-right', 'right']]) $(id).addEventListener('click', () => updateRibbonStyle('align', align));
$('ribbon-text-color').addEventListener('input', (event) => updateRibbonStyle('color', event.target.value));
$('ribbon-background').addEventListener('input', (event) => { current().background = event.target.value; changed(); renderCanvas(); renderFields(); });
$('ribbon-reset-background').addEventListener('click', () => { delete current().background; changed(); render(); });
$('ribbon-transition').addEventListener('change', (event) => { current().transition = event.target.value; changed(); });
$('toggle-grid').addEventListener('click', () => {
  const active = $('canvas').classList.toggle('editor-grid');
  $('toggle-grid').setAttribute('aria-pressed', String(active));
});
$('ribbon-aspect').addEventListener('change', (event) => { $('aspect-ratio').value = event.target.value; $('aspect-ratio').dispatchEvent(new Event('change', { bubbles: true })); });
$('ribbon-reset-text').addEventListener('click', () => { delete current().textStyles; changed(); renderCanvas(); renderFields(); });
window.refreshEditorRibbon();
