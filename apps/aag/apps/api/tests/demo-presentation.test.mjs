import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createStore } from '../src/store.mjs';
import { createMaterialStore } from '../src/material-store.mjs';
import { demoMaterial } from '../src/demo-material.mjs';

test('sample presentation saves and reopens with formatted text and an interactive cloud', () => {
  const directory = mkdtempSync(join(tmpdir(), 'aag-demo-'));
  const path = join(directory, 'aag.sqlite');
  const users = createStore(path);
  const materials = createMaterialStore(path, demoMaterial);
  try {
    const admin = users.createUser({ login: 'demo-admin', displayName: 'Проверка', role: 'admin', password: 'a-local-test-password' });
    const created = materials.create(demoMaterial, admin.id);
    const reopened = materials.get(created.id, admin.id);
    assert.equal(reopened.slides.length, 6);
    assert.equal(reopened.slides[1].elements[1].runs[1].color, '#7b46ce');
    assert.equal(reopened.slides[4].type, 'word-cloud');
  } finally {
    materials.close(); users.close(); rmSync(directory, { recursive: true, force: true });
  }
});
