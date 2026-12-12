import { createStore } from './store.mjs';
import { createMaterialStore } from './material-store.mjs';
import { demoMaterial } from './demo-material.mjs';

const path = process.env.AAG_DB_PATH;
if (!path) throw new Error('Укажите AAG_DB_PATH.');
const users = createStore(path);
const materials = createMaterialStore(path, demoMaterial);
try {
  const owner = users.listUsers().find((user) => user.role === 'admin') ?? users.listUsers().find((user) => user.role === 'host');
  if (!owner) throw new Error('Нет ведущего для демонстрационной презентации.');
  const existing = materials.list(owner.id).find((material) => material.ownerId === owner.id && material.title === demoMaterial.title);
  const result = existing ?? materials.create(demoMaterial, owner.id);
  console.log(`Демонстрационная презентация: ${result.id}; слайдов: ${result.slideCount ?? result.slides.length}; ${existing ? 'уже существует' : 'создана'}.`);
} finally {
  materials.close();
  users.close();
}
