import { useState } from 'react';
import Modal from './Modal.jsx';
import Viewer3D from './Viewer3D.jsx';
import { downloadUrl, fileUrl } from '../api.js';
import { PREVIEW_EXT, STATUS, STATUS_ICON, ext, formatSize, statusText } from '../config.js';

export default function PartDetail({ part, busy, onEdit, onDelete, onClose }) {
  const previewable = part.models.filter((m) => PREVIEW_EXT.includes(ext(m.path)));
  const [image, setImage] = useState(0);
  const [modelPath, setModelPath] = useState(previewable[0]?.path);
  const model = previewable.find((m) => m.path === modelPath) ?? previewable[0];
  const photo = part.images[image] ?? part.images[0];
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
          <Viewer3D file={model} />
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

      {photo && (
        <section>
          <a href={fileUrl(photo.path)} target="_blank" rel="noreferrer">
            <img className="photo" src={fileUrl(photo.path)} alt={part.name} />
          </a>
          {part.images.length > 1 && (
            <div className="thumbs">
              {part.images.map((img, i) => (
                <button key={img.path} className={img.path === photo.path ? 'active' : ''} onClick={() => setImage(i)} aria-label={img.name}>
                  <img src={fileUrl(img.path)} alt="" />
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
              <a className="btn small" href={downloadUrl(file)}>הורדה</a>
            </li>
          ))}
        </ul>
      )}

      {part.updatedAt && <p className="hint">עודכן ב-{new Date(part.updatedAt).toLocaleString('he-IL')}</p>}
      <div className="actions">
        <button className="btn primary" onClick={onEdit} disabled={busy}>עריכה</button>
        <button className="btn danger" onClick={onDelete} disabled={busy}>{busy ? 'מוחק…' : 'מחיקה'}</button>
      </div>
    </Modal>
  );
}
