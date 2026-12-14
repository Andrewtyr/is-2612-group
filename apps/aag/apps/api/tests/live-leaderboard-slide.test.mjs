import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createLiveStore } from '../src/live-store.mjs';
import { validateMaterial } from '../src/material-store.mjs';

test('final ranking slide shows sorted scores without a separate publish action', () => {
  const directory = mkdtempSync(join(tmpdir(), 'aag-final-rank-'));
  const material = validateMaterial({ title: 'Проверка', slides: [
    { type: 'quiz', title: 'Вопрос', options: ['Да', 'Нет'], correctIndex: 0, points: 100 },
    { type: 'leaderboard', title: 'Итоги', showPoints: true },
  ] });
  const live = createLiveStore(join(directory, 'live.sqlite'), material, () => 1_000);
  try {
    const event = live.start(1, material, { ratingEnabled: true });
    const first = live.join(event.code, 'Анна');
    const second = live.join(event.code, 'Борис');
    live.open(event.id, 1);
    live.respond(event.id, first.participantToken, 0, 0);
    live.respond(event.id, second.participantToken, 1, 0);
    live.setSlide(event.id, 1, 1);
    const projector = live.getProjector(event.id, 1);
    assert.deepEqual(projector.leaderboard.map(({ name, points, place }) => ({ name, points, place })), [
      { name: 'Анна', points: 100, place: 1 }, { name: 'Борис', points: 0, place: 2 },
    ]);
    assert.equal(projector.event.leaderboardPublished, false);
    assert.equal(live.getParticipant(event.id, second.participantToken).leaderboard.length, 2);
  } finally { live.close(); rmSync(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
});

test('ranking slide accepts score visibility and disabled rating exposes no ranking', () => {
  const directory = mkdtempSync(join(tmpdir(), 'aag-rank-off-'));
  const material = validateMaterial({ title: 'Проверка', slides: [{ type: 'leaderboard', title: 'Итоги', showPoints: false }] });
  const live = createLiveStore(join(directory, 'live.sqlite'), material, () => 1_000);
  try {
    const event = live.start(1, material, { ratingEnabled: false });
    const person = live.join(event.code, 'Анна');
    assert.equal(material.slides[0].showPoints, false);
    assert.deepEqual(live.getProjector(event.id, 1).leaderboard, []);
    assert.deepEqual(live.getParticipant(event.id, person.participantToken).leaderboard, []);
  } finally { live.close(); rmSync(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
});
