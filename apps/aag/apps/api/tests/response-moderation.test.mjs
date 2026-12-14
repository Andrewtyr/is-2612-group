import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createLiveStore } from '../src/live-store.mjs';
import { isBlockedResponse } from '../src/response-moderation.mjs';

test('moderation catches abusive and political spelling variants without blocking ordinary words', () => {
  for (const value of ['Ездин хуй', 'Ездин х у й', 'х у й', 'x*yй', 'п0литика', 'ПРЕЗИДЕНТ', 'идиот', 'бл@дь']) assert.equal(isBlockedResponse(value), true, value);
  for (const value of ['страхуй', 'гребля', 'Занятие по истории', 'полезная дискуссия']) assert.equal(isBlockedResponse(value), false, value);
  assert.equal(isBlockedResponse('нежелательное выражение', 'нежелательное выражение'), true);
});

test('the same moderation applies to participant names, free answers and word clouds', () => {
  const directory = mkdtempSync(join(tmpdir(), 'aag-moderation-'));
  const blocklist = join(directory, 'words.txt');
  writeFileSync(blocklist, 'запретная фраза\n');
  const material = { title: 'Проверка', slides: [{ type: 'text', title: 'Ответ', timeSeconds: 30 }, { type: 'word-cloud', title: 'Облако', timeSeconds: 30 }] };
  const live = createLiveStore(join(directory, 'live.sqlite'), material, () => 1_000, { bannedWordsPath: blocklist });
  try {
    const event = live.start(1);
    assert.throws(() => live.join(event.code, 'Ездин хуй'), /имя участника/i);
    const person = live.join(event.code, 'Анна');
    live.open(event.id, 1);
    assert.throws(() => live.respond(event.id, person.participantToken, 'запретная фраза', 0), /запрещённое/i);
    live.setSlide(event.id, 1, 1); live.open(event.id, 1);
    assert.throws(() => live.respond(event.id, person.participantToken, 'п0литика', 1), /запрещено/i);
    live.respond(event.id, person.participantToken, 'Полезно', 1);
  } finally { live.close(); rmSync(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
});
