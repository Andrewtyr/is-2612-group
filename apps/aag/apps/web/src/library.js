const $ = (id) => document.getElementById(id);
let csrf = null;
let allMaterials = [];
const mib = 1024 * 1024;
const sizeText = (bytes) => bytes >= 1024 * mib ? `${(bytes / 1024 / mib).toLocaleString('ru-RU', { maximumFractionDigits: 1 })} ГБ` : `${(bytes / mib).toLocaleString('ru-RU', { maximumFractionDigits: 1 })} МБ`;
const message = (value) => { $('message').textContent = value; };
async function api(path, method = 'GET', data) {
  const response = await fetch(path, { method, credentials: 'same-origin', headers: { ...(data ? { 'content-type': 'application/json' } : {}), ...(csrf && method !== 'GET' ? { 'x-csrf-token': csrf } : {}) }, ...(data ? { body: JSON.stringify(data) } : {}) });
  const result = await response.json(); if (!response.ok) throw new Error(result.error ?? 'Не удалось выполнить действие.'); return result;
}
const cardButton = (text, href) => { const link = document.createElement('a'); link.className = 'button button-secondary'; link.textContent = text; link.href = href; return link; };
const slideWord = (count) => count % 10 === 1 && count % 100 !== 11 ? 'слайд' : count % 10 >= 2 && count % 10 <= 4 && (count % 100 < 12 || count % 100 > 14) ? 'слайда' : 'слайдов';
async function load() {
  const { materials } = await api($('show-archive').checked ? '/aag/api/materials?archived=1' : '/aag/api/materials');
  allMaterials = materials;
  renderMaterials();
  $('login-panel').hidden = true; $('library-panel').hidden = false;
  api('/aag/api/storage').then(({ storage }) => {
    if (!storage) return;
    $('storage-value').textContent = storage.limitBytes === null ? `${sizeText(storage.usedBytes)} занято` : `${sizeText(storage.usedBytes)} из ${sizeText(storage.limitBytes)}`;
    $('storage-progress').value = storage.limitBytes ? Math.min(100, storage.usedBytes / storage.limitBytes * 100) : 0;
    $('storage-detail').textContent = `${sizeText(storage.materialBytes)} — презентации · ${sizeText(storage.assetBytes + storage.importBytes)} — файлы${storage.limitBytes === null ? ' · лимит не установлен' : ''}`;
  }).catch((issue) => message(issue.message));
}
function renderMaterials() {
  const box = $('materials'); box.replaceChildren();
  const query = $('material-search').value.trim().toLocaleLowerCase('ru-RU');
  const materials = allMaterials.filter((item) => item.title.toLocaleLowerCase('ru-RU').includes(query));
  if (!materials.length) { const empty = document.createElement('p'); empty.textContent = $('show-archive').checked ? 'В архиве ничего не найдено.' : 'Материалы не найдены.'; box.append(empty); }
  for (const material of materials) {
    const card = document.createElement('article'); card.className = 'panel material-card';
    const kind = document.createElement('small'); kind.textContent = material.deletedAt ? 'В АРХИВЕ' : material.isTemplate ? 'ГОТОВЫЙ ОБРАЗЕЦ' : 'ПРЕЗЕНТАЦИЯ';
    const preview = document.createElement('div'); preview.className = 'material-preview'; preview.setAttribute('aria-hidden', 'true'); preview.innerHTML = '<span></span><i></i><i></i>';
    const title = document.createElement('h2'); title.textContent = material.title;
    const count = document.createElement('p'); count.textContent = `${material.slideCount} ${slideWord(material.slideCount)} · версия ${material.version}`;
    const actions = document.createElement('div'); actions.className = 'card-actions';
    if (material.deletedAt) {
      const restore = document.createElement('button'); restore.className = 'button button-secondary'; restore.textContent = 'Восстановить';
      restore.addEventListener('click', async () => { try { await api(`/aag/api/materials/${material.id}/restore`, 'POST'); await load(); message('Материал восстановлен.'); } catch (issue) { message(issue.message); } });
      actions.append(restore);
    } else if (material.isTemplate) {
      actions.append(cardButton('Провести', `./host.html?material=${material.id}`));
      const copy = document.createElement('button'); copy.className = 'button button-secondary'; copy.textContent = 'Сделать копию';
      copy.addEventListener('click', async () => { try { const full = (await api(`/aag/api/materials/${material.id}`)).material; const created = await api('/aag/api/materials', 'POST', { title: `${full.title} — копия`, audience: full.audience, description: full.description, slides: full.slides }); location.href = `./editor.html?material=${created.material.id}`; } catch (issue) { message(issue.message); } });
      actions.append(copy);
    } else {
      actions.append(cardButton('Провести', `./host.html?material=${material.id}`));
      actions.append(cardButton('Редактировать', `./editor.html?material=${material.id}`));
      const copy = document.createElement('button'); copy.className = 'button button-secondary'; copy.textContent = 'Копировать';
      copy.addEventListener('click', async () => { try { const full = (await api(`/aag/api/materials/${material.id}`)).material; const created = await api('/aag/api/materials', 'POST', { ...full, title: `${full.title} — копия` }); location.href = `./editor.html?material=${created.material.id}`; } catch (issue) { message(issue.message); } });
      actions.append(copy);
      const remove = document.createElement('button'); remove.className = 'button button-quiet'; remove.textContent = 'Удалить';
      remove.addEventListener('click', async () => { if (!confirm(`Удалить материал «${material.title}»? Прошлые сессии останутся в истории.`)) return; try { await api(`/aag/api/materials/${material.id}`, 'DELETE'); await load(); message('Материал удалён.'); } catch (issue) { message(issue.message); } });
      actions.append(remove);
    }
    card.append(preview, kind, title, count, actions); box.append(card);
  }
}
$('material-search').addEventListener('input', renderMaterials);
async function prepareMaterialImport(input) {
  if (input?.format !== 'aag-material-bundle-v1') return input;
  if (!input.material || !Array.isArray(input.material.slides) || !Array.isArray(input.assets) || input.assets.length > 12) throw new Error('В файле повреждена презентация со снимками.');
  const assets = new Map();
  for (const asset of input.assets) {
    if (!asset || typeof asset.key !== 'string' || !/^[a-z0-9_-]{1,40}$/i.test(asset.key) || !['image/png', 'image/jpeg'].includes(asset.mimeType) || typeof asset.base64 !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(asset.base64) || asset.base64.length > 14_000_000 || assets.has(asset.key)) throw new Error('Один из снимков интерфейса повреждён.');
    assets.set(asset.key, asset);
  }
  const material = structuredClone(input.material);
  const referenced = [...new Set(material.slides.flatMap((slide) => (slide.elements ?? []).filter((element) => element.assetKey).map((element) => element.assetKey)))];
  if (referenced.some((key) => !assets.has(key))) throw new Error('В презентации отсутствует снимок интерфейса.');
  const uploaded = new Map();
  for (const [index, key] of referenced.entries()) {
    const asset = assets.get(key);
    let bytes;
    try { bytes = Uint8Array.from(atob(asset.base64), (character) => character.charCodeAt(0)); }
    catch { throw new Error('Не удалось прочитать снимок интерфейса.'); }
    if (bytes.length > 10 * mib) throw new Error('Снимок интерфейса больше 10 МБ.');
    message(`Загружаем снимки интерфейса: ${index + 1} из ${referenced.length}…`);
    const response = await fetch('/aag/api/assets', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': asset.mimeType, 'x-csrf-token': csrf }, body: bytes });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? 'Не удалось загрузить снимок интерфейса.');
    uploaded.set(key, result.asset.id);
  }
  for (const slide of material.slides) for (const element of slide.elements ?? []) if (element.assetKey) { element.assetId = uploaded.get(element.assetKey); delete element.assetKey; }
  return material;
}
$('material-import').addEventListener('submit', async (event) => {
  event.preventDefault();
  const file = $('material-import-file').files?.[0];
  if (!file) return message('Выберите файл презентации .json.');
  if (file.size > 16 * mib) return message('Файл презентации слишком большой. Максимум 16 МБ.');
  const button = $('material-import-button');
  button.disabled = true;
  try {
    const material = await prepareMaterialImport(JSON.parse(await file.text()));
    if (!material || typeof material !== 'object' || Array.isArray(material) || !Array.isArray(material.slides)) throw new Error('В файле нет слайдов презентации.');
    const created = await api('/aag/api/materials', 'POST', material);
    location.href = `./editor.html?material=${created.material.id}`;
  } catch (issue) {
    message(issue instanceof SyntaxError ? 'Не удалось прочитать файл .json. Проверьте формат презентации.' : issue.message);
  } finally { button.disabled = false; }
});
$('show-archive').addEventListener('change', () => load().catch((issue) => message(issue.message)));
$('library-logout').addEventListener('click', async () => { try { await api('/aag/api/auth/logout', 'POST'); csrf = null; location.href = './index.html'; } catch (issue) { message(issue.message); } });
$('login-form').addEventListener('submit', async (event) => { event.preventDefault(); const form = event.currentTarget; try { const result = await api('/aag/api/auth/login', 'POST', Object.fromEntries(new FormData(form))); csrf = result.csrfToken; $('library-greeting').textContent = `Здравствуйте, ${result.user.displayName}`; form.reset(); await load(); message(''); } catch (issue) { message(issue.message); } });
api('/aag/api/auth/me').then(async (result) => { csrf = result.csrfToken; $('library-greeting').textContent = `Здравствуйте, ${result.user.displayName}`; await load(); }).catch(() => { $('login-panel').hidden = false; });
