import { rawUrl } from '../github.js';
import { STATUS, STATUS_ICON } from '../config.js';

export default function PartCard({ part, busy, onOpen, onStatus }) {
  return (
    <article className="card">
      <button className="thumb" onClick={onOpen} aria-label={`פתיחת ${part.name}`}>
        {part.images[0] ? (
          <img src={rawUrl(part.images[0].path)} alt="" loading="lazy" />
        ) : (
          <span className="placeholder">{part.models.length ? '3D' : '⬡'}</span>
        )}
      </button>
      <div className="card-body">
        <h3><button onClick={onOpen}>{part.name}</button></h3>
        {part.description && <p className="desc">{part.description}</p>}
        <p className="meta">{part.images.length} תמונות · {part.models.length} קבצי 3D</p>
        <div className="statuses">
          {Object.keys(STATUS).map((key) => (
            <label key={key} className={`status ${part[key].value}`}>
              <span aria-hidden="true">{STATUS_ICON[part[key].value]}</span>
              <select
                value={part[key].value}
                disabled={busy}
                aria-label={`סטטוס ${STATUS[key].title} של ${part.name}`}
                onChange={(e) => onStatus(key, e.target.value)}
              >
                <option value="no">{STATUS[key].no}</option>
                <option value="yes">{STATUS[key].yes}</option>
                <option value="other">
                  {part[key].value === 'other' && part[key].note ? part[key].note : `אחר (${STATUS[key].title})`}
                </option>
              </select>
            </label>
          ))}
        </div>
        {busy && <p className="meta" role="status">שומר…</p>}
      </div>
    </article>
  );
}
