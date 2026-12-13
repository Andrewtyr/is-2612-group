import { DatabaseSync } from 'node:sqlite';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const fail = (status, message) => { const issue = new Error(message); issue.status = status; throw issue; };
const fileBytes = (path) => { try { return statSync(path).size; } catch (issue) { if (issue.code === 'ENOENT') return 0; throw issue; } };
function treeBytes(path) {
  try { return readdirSync(path, { withFileTypes: true }).reduce((sum, entry) => sum + (entry.isDirectory() ? treeBytes(join(path, entry.name)) : fileBytes(join(path, entry.name))), 0); }
  catch (issue) { if (issue.code === 'ENOENT') return 0; throw issue; }
}

export function createStorageQuota(dbPath, uploadRoot) {
  const db = new DatabaseSync(dbPath);
  const reservations = new Map();
  const usage = (ownerId) => {
    const materialBytes = db.prepare('SELECT COALESCE(sum(length(CAST(content_json AS BLOB))),0) AS bytes FROM materials WHERE owner_id=?').get(ownerId).bytes;
    const assetBytes = db.prepare('SELECT id,extension FROM assets WHERE owner_id=?').all(ownerId).reduce((sum, row) => sum + fileBytes(join(uploadRoot, 'assets', row.id + row.extension)), 0);
    const importBytes = db.prepare('SELECT id FROM imports WHERE owner_id=?').all(ownerId).reduce((sum, row) => sum + treeBytes(join(uploadRoot, row.id)), 0);
    return { materialBytes, assetBytes, importBytes, usedBytes: materialBytes + assetBytes + importBytes };
  };
  const limit = (ownerId) => {
    const row = db.prepare('SELECT storage_limit_bytes FROM users WHERE id=?').get(ownerId);
    if (!row) fail(403, 'Учётная запись недоступна.');
    return row.storage_limit_bytes;
  };
  const reserved = (ownerId, except) => [...reservations].reduce((sum, [key, value]) => sum + (key !== except && value.ownerId === ownerId ? value.bytes : 0), 0);
  const assertChange = (ownerId, deltaBytes, except) => {
    if (!db.prepare('SELECT id FROM users WHERE id=? AND deleted_at IS NULL').get(ownerId)) fail(403, 'Учётная запись недоступна.');
    const max = limit(ownerId);
    if (max !== null && usage(ownerId).usedBytes + reserved(ownerId, except) + deltaBytes > max) fail(413, 'Недостаточно места для презентаций. Попросите администратора увеличить лимит.');
  };
  return {
    close: () => db.close(),
    get(ownerId) { return { ...usage(ownerId), limitBytes: limit(ownerId) }; },
    assertChange,
    reserve(ownerId, bytes) {
      assertChange(ownerId, bytes);
      const key = Symbol('upload');
      reservations.set(key, { ownerId, bytes });
      return {
        ensure(actualBytes) { if (actualBytes > reservations.get(key).bytes) { assertChange(ownerId, actualBytes, key); reservations.get(key).bytes = actualBytes; } },
        check(actualBytes) { assertChange(ownerId, actualBytes, key); },
        release() { reservations.delete(key); },
      };
    },
  };
}
