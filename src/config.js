// The repository that stores the parts and their files.
export const OWNER = 'YeahCoderE';
export const REPO = 'BenderBase';
export const BRANCH = 'main';

export const MAX_FILE_MB = 50;

export const IMAGE_EXT = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'avif'];
export const MODEL_EXT = ['stl', 'obj', '3mf', 'glb', 'gltf', 'step', 'stp', 'iges', 'igs', 'f3d', 'sldprt', 'sldasm', 'dxf', 'gcode', 'bgcode'];
export const PREVIEW_EXT = ['stl', 'obj', '3mf', 'glb', 'gltf'];

export const ext = (name) => name.split('.').pop().toLowerCase();

export const fileKind = (name) => {
  if (IMAGE_EXT.includes(ext(name))) return 'image';
  if (MODEL_EXT.includes(ext(name))) return 'model';
  return null;
};

export const STATUS = {
  made: { title: 'ייצור', yes: 'יוצר', no: 'לא יוצר' },
  printed: { title: 'הדפסה', yes: 'הודפס', no: 'לא הודפס' },
};

export const STATUS_ICON = { yes: '✓', no: '○', other: '◆' };

export const statusText = (key, status) =>
  status.value === 'other' ? status.note || 'אחר' : STATUS[key][status.value];
