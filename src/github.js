// The GitHub repository is the database: every part is a folder under data/parts/
// holding part.json, images/ and models/. Each save is a single commit.
import { OWNER, REPO, BRANCH, fileKind } from './config.js';

const REPO_PATH = `/repos/${OWNER}/${REPO}`;
const PARTS_DIR = 'data/parts';
const TOKEN_KEY = 'benderbase.token';

export const getToken = () => localStorage.getItem(TOKEN_KEY) || '';
export const storeToken = (token) =>
  token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY);

export const rawUrl = (path, ref = BRANCH) =>
  `https://raw.githubusercontent.com/${OWNER}/${REPO}/${ref}/${path.split('/').map(encodeURIComponent).join('/')}`;

export class GitHubError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function api(path, { token, method = 'GET', body } = {}) {
  const res = await fetch(`https://api.github.com${path}`, {
    method,
    cache: 'no-store',
    headers: {
      Accept: 'application/vnd.github+json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  if (res.ok) return res.json();

  let message = `שגיאה מ-GitHub (${res.status})`;
  if (res.status === 401) message = 'הטוקן לא תקין או שפג תוקפו. התחברו מחדש.';
  else if ((res.status === 403 || res.status === 429) && res.headers.get('x-ratelimit-remaining') === '0')
    message = 'הגעתם למגבלת הבקשות של GitHub. התחברו עם טוקן או נסו שוב מאוחר יותר.';
  else if (method !== 'GET' && (res.status === 403 || res.status === 404))
    message = 'לטוקן אין הרשאת כתיבה לריפו.';
  throw new GitHubError(message, res.status);
}

export async function signIn(token) {
  const [user, repo] = await Promise.all([api('/user', { token }), api(REPO_PATH, { token })]);
  if (!repo.permissions?.push) {
    throw new GitHubError(`לחשבון ${user.login} אין הרשאת כתיבה. בקשו מבעל הריפו להוסיף אתכם כשותפים.`, 403);
  }
  return user.login;
}

async function headSha(token) {
  const ref = await api(`${REPO_PATH}/git/ref/heads/${BRANCH}`, { token });
  return ref.object.sha;
}

async function listFiles(token, sha) {
  const { tree } = await api(`${REPO_PATH}/git/trees/${sha}?recursive=1`, { token });
  return tree.filter((entry) => entry.type === 'blob').map((entry) => entry.path);
}

async function readPart(sha, id) {
  const res = await fetch(rawUrl(`${PARTS_DIR}/${id}/part.json`, sha));
  if (res.status === 404) return null;
  if (!res.ok) throw new GitHubError(`קריאת החלק נכשלה (${res.status})`, res.status);
  const part = await res.json();
  const status = (s) => ({ value: ['yes', 'no', 'other'].includes(s?.value) ? s.value : 'no', note: s?.note || '' });
  return {
    ...part,
    id,
    name: part.name || id,
    description: part.description || '',
    made: status(part.made),
    printed: status(part.printed),
    images: part.images || [],
    models: part.models || [],
  };
}

export async function loadParts(token) {
  const sha = await headSha(token);
  const ids = (await listFiles(token, sha))
    .map((path) => path.match(/^data\/parts\/([^/]+)\/part\.json$/)?.[1])
    .filter(Boolean);
  const results = await Promise.allSettled(ids.map((id) => readPart(sha, id)));
  return {
    parts: results.map((r) => r.value).filter(Boolean),
    failed: results.filter((r) => r.status === 'rejected').length,
  };
}

// Builds a commit on top of the latest head, and retries if someone else pushed in between.
async function commit(token, message, buildEntries) {
  for (let attempt = 1; ; attempt++) {
    const parent = await headSha(token);
    const entries = await buildEntries(parent);
    if (!entries.length) return;
    const { tree } = await api(`${REPO_PATH}/git/commits/${parent}`, { token });
    const newTree = await api(`${REPO_PATH}/git/trees`, {
      token,
      method: 'POST',
      body: { base_tree: tree.sha, tree: entries },
    });
    const newCommit = await api(`${REPO_PATH}/git/commits`, {
      token,
      method: 'POST',
      body: { message, tree: newTree.sha, parents: [parent] },
    });
    try {
      await api(`${REPO_PATH}/git/refs/heads/${BRANCH}`, {
        token,
        method: 'PATCH',
        body: { sha: newCommit.sha },
      });
      return;
    } catch (err) {
      if (err.status !== 422 || attempt >= 5) throw err;
    }
  }
}

async function toBase64(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

const shortId = () => Math.random().toString(36).slice(2, 8);
const safeName = (name) => name.replace(/[\\/:*?"<>|#%\u0000-\u001f]+/g, '_').slice(-80);
const blobEntry = (path, rest) => ({ path, mode: '100644', type: 'blob', ...rest });

export async function savePart(token, { id, changes, newFiles = [], removedPaths = [], author, onProgress }) {
  const isNew = !id;
  const partId = id || `${Date.now().toString(36)}-${shortId()}`;
  const folder = `${PARTS_DIR}/${partId}/`;

  const uploads = [];
  for (const [i, file] of newFiles.entries()) {
    onProgress?.(`מעלה ${i + 1} מתוך ${newFiles.length}: ${file.name}`);
    const { sha } = await api(`${REPO_PATH}/git/blobs`, {
      token,
      method: 'POST',
      body: { content: await toBase64(file), encoding: 'base64' },
    });
    const kind = fileKind(file.name);
    const subfolder = kind === 'image' ? 'images' : 'models';
    uploads.push({
      kind,
      sha,
      info: { path: `${folder}${subfolder}/${shortId()}-${safeName(file.name)}`, name: file.name, size: file.size },
    });
  }

  onProgress?.('שומר בריפו…');
  let saved;
  await commit(token, `${isNew ? 'Add' : 'Update'} part: ${changes.name ?? partId}`, async (parent) => {
    const current = isNew
      ? { id: partId, images: [], models: [], createdAt: new Date().toISOString(), createdBy: author }
      : await readPart(parent, partId);
    if (!current) throw new GitHubError('החלק נמחק בינתיים על ידי מישהו אחר.', 404);

    const keep = (list) => list.filter((f) => !removedPaths.includes(f.path));
    const added = (kind) => uploads.filter((u) => u.kind === kind).map((u) => u.info);
    saved = {
      ...current,
      ...changes,
      images: [...keep(current.images), ...added('image')],
      models: [...keep(current.models), ...added('model')],
      updatedAt: new Date().toISOString(),
    };

    const existing = removedPaths.length ? new Set(await listFiles(token, parent)) : new Set();
    return [
      blobEntry(`${folder}part.json`, { content: `${JSON.stringify(saved, null, 2)}\n` }),
      ...uploads.map((u) => blobEntry(u.info.path, { sha: u.sha })),
      ...removedPaths
        .filter((path) => path.startsWith(folder) && existing.has(path))
        .map((path) => blobEntry(path, { sha: null })),
    ];
  });
  return saved;
}

export async function deletePart(token, part) {
  const folder = `${PARTS_DIR}/${part.id}/`;
  await commit(token, `Delete part: ${part.name}`, async (parent) =>
    (await listFiles(token, parent))
      .filter((path) => path.startsWith(folder))
      .map((path) => blobEntry(path, { sha: null })),
  );
}
