import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const builtInPath = resolve(import.meta.dirname, '../config/word-cloud-blocklist.txt');
const confusables = { a: 'а', b: 'в', c: 'с', e: 'е', h: 'н', k: 'к', m: 'м', o: 'о', p: 'р', t: 'т', x: 'х', y: 'у', 0: 'о', 1: 'и', 3: 'з', 4: 'ч', 6: 'б', '@': 'а' };
const normalizeLetters = (value) => String(value ?? '').normalize('NFKD').replace(/[\p{M}\p{Default_Ignorable_Code_Point}]/gu, '').toLocaleLowerCase('ru-RU').replace(/ё/g, 'е');
export function moderationTokens(value) {
  const raw = normalizeLetters(value).match(/[\p{L}\p{N}@]+/gu) ?? [];
  return raw.map((token) => /[а-я]/u.test(token) || token.length === 1 ? [...token].map((letter) => confusables[letter] ?? letter).join('') : token);
}
const entriesFrom = (contents) => contents.split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith('#')).map(moderationTokens).filter((tokens) => tokens.length);
const builtInEntries = entriesFrom(readFileSync(builtInPath, 'utf8'));
let customCache = { contents: null, entries: [] };
const obsceneRoot = /^(?:(?:на|за|по|про|вы|у|о|об|от|пере|раз|из|до|при)?(?:ху[йеяиёи]|пизд|бляд|блят|ебан|ебат|ебл|ебуч|ебись|ебал|заеб|уеб|наеб|выеб|проеб)|долбоеб|мудач|мудак|гандон|пидор|пидар|педик|сука|сучк|шлюх|ублюд|мраз|твар|урод|дебил|идиот|кретин|фашист|нацист)[а-я]*$/u;
const politicalRoot = /^(?:политик[а-я]*|президент[а-я]*|выбор[а-я]*|депутат[а-я]*|партия|партии|пут[иы]н[а-я]*|зеленск[а-я]*|трамп[а-я]*|байден[а-я]*|навальн[а-я]*|войн[а-я]*|пропаганд[а-я]*)$/u;
const transliteratedRoot = /^(?:huy|hui|khuy|pizd[a-z]*|blya(?:d|t)[a-z]*|y?ebat[a-z]*|suka|mudak|pidor|dolboyob|idiot|politika|prezident|putin|zelensky|trump|biden|voyna|voina)$/u;
function containsEntry(tokens, entry) {
  for (let index = 0; index <= tokens.length - entry.length; index++) {
    if (entry.every((word, offset) => tokens[index + offset] === word)) return true;
  }
  return false;
}
export function isBlockedResponse(value, customContents = '') {
  const tokens = moderationTokens(value);
  if (!tokens.length) return false;
  const joined = tokens.join('');
  const candidates = [...tokens, ...(tokens.length > 1 && joined.length <= 40 ? [joined] : [])];
  for (let start = 0; start < tokens.length; start++) {
    if (tokens[start].length !== 1) continue;
    let spaced = '';
    for (let index = start; index < Math.min(tokens.length, start + 16) && tokens[index].length === 1; index++) {
      spaced += tokens[index];
      if (spaced.length >= 3) candidates.push(spaced);
    }
  }
  if (candidates.some((word) => obsceneRoot.test(word) || politicalRoot.test(word) || transliteratedRoot.test(word))) return true;
  if (String(value).includes('@') && isBlockedResponse(String(value).replaceAll('@', 'я'), customContents)) return true;
  if (customCache.contents !== customContents) customCache = { contents: customContents, entries: entriesFrom(customContents) };
  return [...builtInEntries, ...customCache.entries].some((entry) => containsEntry(tokens, entry) || (entry.length === 1 && joined === entry[0]));
}
