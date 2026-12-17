// Copies every part and its files into data/parts/, so the repo keeps a full copy.
import { access, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SUPABASE_URL, SUPABASE_KEY, fileKind } from '../src/config.js';

const root = fileURLToPath(new URL('../data/parts/', import.meta.url));
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const exists = (path) => access(path).then(() => true, () => false);

const res = await fetch(`${SUPABASE_URL}/rest/v1/parts?select=*&order=created_at`, {
  headers: { apikey: SUPABASE_KEY },
});
if (!res.ok) throw new Error(`Loading parts failed: ${res.status} ${await res.text()}`);

for (const row of await res.json()) {
  if (!UUID.test(row.id)) continue;
  const folder = join(root, row.id);
  if (row.deleted_at) {
    await rm(folder, { recursive: true, force: true });
    continue;
  }

  // Anyone can write to the database, so nothing in it is trusted as a file path.
  const stored = new RegExp(`^${row.id}/([0-9a-f]{8})\\.[a-z0-9]+$`);
  const keep = new Set();
  const files = [];
  for (const file of Array.isArray(row.files) ? row.files : []) {
    const match = stored.exec(file?.path);
    const kind = match && fileKind(file.path);
    if (!kind) continue;

    const safeName = String(file.name).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').slice(-60).replace(/[. ]+$/, '');
    const relative = `${kind}s/${match[1]}-${safeName}`;
    const target = join(folder, `${kind}s`, `${match[1]}-${safeName}`);
    if (!(await exists(target))) {
      const download = await fetch(`${SUPABASE_URL}/storage/v1/object/public/parts/${file.path}`);
      if (!download.ok) {
        console.warn(`Skipping ${file.path}: ${download.status}`);
        continue;
      }
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, Buffer.from(await download.arrayBuffer()));
    }
    keep.add(target);
    files.push({ name: file.name, path: `data/parts/${row.id}/${relative}` });
  }

  for (const sub of ['images', 'models']) {
    for (const name of await readdir(join(folder, sub)).catch(() => [])) {
      const path = join(folder, sub, name);
      if (!keep.has(path)) await rm(path, { force: true });
    }
  }

  const { name, description, made, made_note, printed, printed_note, created_at, updated_at } = row;
  const info = { id: row.id, name, description, made, made_note, printed, printed_note, created_at, updated_at, files };
  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, 'part.json'), `${JSON.stringify(info, null, 2)}\n`);
}
