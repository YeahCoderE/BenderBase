// Parts and files live in Supabase; a scheduled GitHub Action copies them into data/ in this repo.
// The publishable key is meant to be public. What it may do is set in supabase/schema.sql.
export const SUPABASE_URL = 'https://jadhwghtmkvhnbarjcml.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_-icYWpjxWagHyQzrHQTTOg_L7qrWZAv';

export const REPO_FILES_URL = 'https://github.com/YeahCoderE/BenderBase/tree/main/data/parts';

export const MAX_FILE_MB = 50;
export const MAX_FILES_PER_PART = 40;

export const IMAGE_EXT = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'avif'];
export const MODEL_EXT = ['stl', 'obj', '3mf', 'glb', 'gltf', 'step', 'stp', 'iges', 'igs', 'f3d', 'sldprt', 'sldasm', 'dxf', 'gcode', 'bgcode'];
export const PREVIEW_EXT = ['stl', 'obj', '3mf', 'glb', 'gltf'];

export const ext = (name) => name.split('.').pop().toLowerCase();

export const fileKind = (name) => {
  if (IMAGE_EXT.includes(ext(name))) return 'image';
  if (MODEL_EXT.includes(ext(name))) return 'model';
  return null;
};

export const formatSize = (bytes) =>
  bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

export const STATUS = {
  made: { title: 'ייצור', yes: 'יוצר', no: 'לא יוצר' },
  printed: { title: 'הדפסה', yes: 'הודפס', no: 'לא הודפס' },
};

export const STATUS_ICON = { yes: '✓', no: '○', other: '◆' };

export const statusText = (key, status) =>
  status.value === 'other' ? status.note || 'אחר' : STATUS[key][status.value];
