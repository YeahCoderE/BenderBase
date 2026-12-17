import { lazy, Suspense, useState } from 'react';
import Modal from './Modal.jsx';
import { formatSize } from './PartForm.jsx';
import { rawUrl } from '../github.js';
import { PREVIEW_EXT, STATUS, STATUS_ICON, ext, statusText } from '../config.js';

const ModelViewer = lazy(() => import('./ModelViewer.jsx'));

async function download(file) {
  const res = await fetch(rawUrl(file.path));
  if (!res.ok) throw new Error(`ההורדה נכשלה (${res.status})`);
  const url = URL.createObjectURL(await res.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function PartDetail({ part, canEdit, busy, onEdit, onDelete, onClose }) {
  const previewable = part.models.filter((m) => PREVIEW_EXT.includes(ext(m.name)));
  const [image, setImage] = useState(0);
  const [modelPath, setModelPath] = useState(previewable[0]?.path);
  const [error, setError] = useState('');
  const model = previewable.find((m) => m.path === modelPath) ?? previewable[0];
  const files = [...part.models, ...part.images];

  return (
    <Modal title={part.name} onClose={onClose} wide>
      <div className="badges">
        {Object.keys(STATUS).map((key) => (
          <span key={key} className={`badge ${part[key].value}`}>
            <span aria-hidden="true">{STATUS_ICON[part[key].value]}</span> {STATUS[key].title}: {statusText(key, part[key])}
          </span>
        ))}
      </div>
      {part.description && <p className="detail-desc">{part.description}</p>}

      {model && (
        <section>
          <Suspense fallback={<div className="viewer"><span className="viewer-msg">טוען מציג…</span></div>}>
            <ModelViewer url={rawUrl(model.path)} type={ext(model.name)} />
          </Suspense>
          {previewable.length > 1 && (
            <div className="tabs">
              {previewable.map((m) => (
                <button key={m.path} className={`btn small${m.path === model.path ? ' active' : ''}`} onClick={() => setModelPath(m.path)}>
                  {m.name}
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {part.images.length > 0 && (
        <section>
          <a href={rawUrl(part.images[image]?.path ?? part.images[0].path)} target="_blank" rel="noreferrer">
            <img className="photo" src={rawUrl(part.images[image]?.path ?? part.images[0].path)} alt={part.name} />
          </a>
          {part.images.length > 1 && (
            <div className="thumbs">
              {part.images.map((img, i) => (
                <button key={img.path} className={i === image ? 'active' : ''} onClick={() => setImage(i)} aria-label={img.name}>
                  <img src={rawUrl(img.path)} alt="" />
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {files.length > 0 && (
        <ul className="files">
          {files.map((file) => (
            <li key={file.path}>
              <span className="file-name">{file.name}</span>
              <span className="file-size">{formatSize(file.size)}</span>
              <button className="btn small" onClick={() => download(file).catch((e) => setError(e.message))}>
                הורדה
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="hint">
        {part.createdBy && <>נוסף על ידי <span dir="ltr">{part.createdBy}</span> · </>}
        {part.updatedAt && <>עודכן ב-{new Date(part.updatedAt).toLocaleString('he-IL')}</>}
      </p>
      {error && <p className="error" role="alert">{error}</p>}
      {canEdit && (
        <div className="actions">
          <button className="btn primary" onClick={onEdit} disabled={busy}>עריכה</button>
          <button className="btn danger" onClick={onDelete} disabled={busy}>{busy ? 'מוחק…' : 'מחיקה'}</button>
        </div>
      )}
    </Modal>
  );
}
