import { lazy, Suspense } from 'react';
import { fileUrl } from '../api.js';
import { ext } from '../config.js';

// three.js is large, so it is only downloaded when a model is opened.
const ModelViewer = lazy(() => import('./ModelViewer.jsx'));

export default function Viewer3D({ file }) {
  return (
    <Suspense fallback={<div className="viewer"><span className="viewer-msg">טוען מציג…</span></div>}>
      <ModelViewer url={fileUrl(file.path)} type={ext(file.path)} />
    </Suspense>
  );
}
