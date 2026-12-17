import StatusControl from './StatusControl.jsx';
import { fileUrl } from '../api.js';
import { STATUS } from '../config.js';

export default function PartCard({ part, busy, onOpen, onStatus }) {
  const counts = [
    part.images.length && `${part.images.length} תמונות`,
    part.models.length && `${part.models.length} קבצי 3D`,
  ].filter(Boolean);

  return (
    <article className="card">
      <button className="thumb" onClick={onOpen} aria-label={`פתיחת ${part.name}`}>
        {part.images[0] ? (
          <img src={fileUrl(part.images[0].path)} alt="" loading="lazy" />
        ) : (
          <span className="placeholder">{part.models.length ? '3D' : '⬡'}</span>
        )}
      </button>
      <div className="card-body">
        <div className="card-text">
          <h3><button onClick={onOpen}>{part.name}</button></h3>
          {part.description && <p className="desc">{part.description}</p>}
          <p className="meta">{counts.length ? counts.join(' · ') : 'אין קבצים'}</p>
        </div>
        <div className="statuses">
          {Object.keys(STATUS).map((key) => (
            <StatusControl key={key} id={key} part={part} busy={busy} onChange={onStatus} />
          ))}
        </div>
      </div>
    </article>
  );
}
