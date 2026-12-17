import { downloadUrl, fileUrl } from '../api.js';
import { PREVIEW_EXT, ext, formatSize } from '../config.js';

export default function FilesView({ files, onPreview, onOpenPart }) {
  return (
    <ul className="file-table">
      {files.map((file) => {
        const canPreview = file.kind === 'image' || PREVIEW_EXT.includes(ext(file.path));
        return (
          <li key={file.path}>
            <button
              className="file-icon"
              onClick={() => canPreview && onPreview(file)}
              disabled={!canPreview}
              aria-label={`צפייה ב-${file.name}`}
            >
              {file.kind === 'image' ? <img src={fileUrl(file.path)} alt="" loading="lazy" /> : ext(file.path).toUpperCase()}
            </button>
            <div className="file-info">
              <span className="file-name">{file.name}</span>
              <button className="link" onClick={() => onOpenPart(file.part.id)}>{file.part.name}</button>
            </div>
            <span className="file-size">{formatSize(file.size)}</span>
            <div className="file-actions">
              {canPreview && <button className="btn small" onClick={() => onPreview(file)}>צפייה</button>}
              <a className="btn small" href={downloadUrl(file)}>הורדה</a>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
