import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateMaterial } from '../src/material-store.mjs';

test('academy history example imports as a complete interactive material', () => {
  const file = new URL('../../../examples/istoriya-aag-interaktiv.json', import.meta.url);
  const material = validateMaterial(JSON.parse(readFileSync(file, 'utf8')));
  assert.equal(material.slides.length, 15);
  assert.equal(material.slides[0].type, 'word-cloud');
  assert.equal(material.slides.at(-1).type, 'leaderboard');
  assert.ok(material.slides.some((slide) => slide.type === 'multi-quiz'));
  assert.ok(material.slides.some((slide) => slide.type === 'poll'));
  assert.ok(material.slides.filter((slide) => slide.type === 'quiz' || slide.type === 'multi-quiz').every((slide) => slide.showPoints === true));
  assert.ok(material.slides.every((slide) => slide.note));
});
