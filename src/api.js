import { SUPABASE_URL, SUPABASE_KEY, IMAGE_EXT, ext, fileKind } from './config.js';

const BUCKET = 'parts';
const SAFE_PATH = /^[0-9a-f-]{36}\/[0-9a-f]{8}\.[a-z0-9]+$/;

export const fileUrl = (path) => `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${path}`;
export const downloadUrl = (file) => `${fileUrl(file.path)}?download=${encodeURIComponent(file.name)}`;

async function request(path, { json, headers, ...options } = {}) {
  let res;
  try {
    res = await fetch(SUPABASE_URL + path, {
      ...options,
      headers: { apikey: SUPABASE_KEY, ...(json && { 'Content-Type': 'application/json' }), ...headers },
      body: json ? JSON.stringify(json) : options.body,
    });
  } catch {
    throw new Error('אין חיבור לשרת. בדקו את האינטרנט ונסו שוב.');
  }
  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    throw new Error(`הפעולה נכשלה (${res.status}) ${detail.message || detail.error || ''}`);
  }
  return res.status === 204 ? null : res.json();
}

function toPart(row) {
  const files = (Array.isArray(row.files) ? row.files : []).filter(
    (f) => f && SAFE_PATH.test(f.path) && typeof f.name === 'string',
  );
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    made: { value: row.made, note: row.made_note },
    printed: { value: row.printed, note: row.printed_note },
    images: files.filter((f) => fileKind(f.path) === 'image'),
    models: files.filter((f) => fileKind(f.path) === 'model'),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const toRow = ({ name, description, made, printed }) => ({
  ...(name !== undefined && { name }),
  ...(description !== undefined && { description }),
  ...(made && { made: made.value, made_note: made.value === 'other' ? made.note.trim() : '' }),
  ...(printed && { printed: printed.value, printed_note: printed.value === 'other' ? printed.note.trim() : '' }),
});

export async function loadParts() {
  const rows = await request('/rest/v1/parts?select=*&deleted_at=is.null&order=created_at.desc');
  return rows.map(toPart);
}

async function uploadFile(partId, file) {
  const type = ext(file.name);
  const path = `${partId}/${crypto.randomUUID().slice(0, 8)}.${type}`;
  const contentType = IMAGE_EXT.includes(type)
    ? file.type || `image/${type === 'jpg' ? 'jpeg' : type}`
    : 'application/octet-stream';
  await request(`/storage/v1/object/${BUCKET}/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': contentType },
    body: file,
  });
  return { path, name: file.name.slice(-120), size: file.size };
}

export async function savePart({ id, changes, newFiles = [], removedPaths = [], onProgress }) {
  const partId = id || crypto.randomUUID();
  const added = [];
  for (const [i, file] of newFiles.entries()) {
    onProgress?.(`מעלה ${i + 1} מתוך ${newFiles.length}: ${file.name}`);
    added.push(await uploadFile(partId, file));
  }

  onProgress?.('שומר…');
  const headers = { Prefer: 'return=representation' };
  const one = `/rest/v1/parts?id=eq.${partId}&deleted_at=is.null`;
  let rows;
  if (!id) {
    rows = await request('/rest/v1/parts', {
      method: 'POST',
      headers,
      json: { id: partId, ...toRow(changes), files: added },
    });
  } else {
    if (added.length || removedPaths.length) {
      rows = await request('/rest/v1/rpc/change_part_files', {
        method: 'POST',
        json: { part_id: id, added, removed: removedPaths },
      });
    }
    const fields = toRow(changes);
    if (Object.keys(fields).length) rows = await request(one, { method: 'PATCH', headers, json: fields });
    rows ??= await request(one);
  }
  if (!rows?.length) throw new Error('החלק נמחק בינתיים על ידי מישהו אחר.');
  return toPart(rows[0]);
}

// Nothing is erased: a deleted part is only hidden, so it can be brought back.
export async function setDeleted(part, deleted) {
  await request(`/rest/v1/parts?id=eq.${part.id}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=representation' },
    json: { deleted_at: deleted ? new Date().toISOString() : null },
  });
}
