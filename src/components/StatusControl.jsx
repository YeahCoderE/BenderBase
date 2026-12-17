import { useState } from 'react';
import { STATUS, STATUS_ICON, statusText } from '../config.js';

// One tap flips between yes and no. The pencil opens a free-text "other" status.
export default function StatusControl({ part, id, busy, onChange }) {
  const status = part[id];
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState('');
  const { title } = STATUS[id];

  if (editing) {
    return (
      <form
        className="status-edit"
        onSubmit={(e) => {
          e.preventDefault();
          setEditing(false);
          onChange(id, { value: 'other', note: note.trim() });
        }}
      >
        <input
          autoFocus
          value={note}
          maxLength={40}
          placeholder={`${title}: מה הסטטוס?`}
          aria-label={`סטטוס ${title} אחר`}
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return;
            e.stopPropagation();
            setEditing(false);
          }}
        />
        <button className="btn small primary">שמירה</button>
        <button type="button" className="btn small" onClick={() => setEditing(false)} aria-label="ביטול">✕</button>
      </form>
    );
  }

  const next = status.value === 'yes' ? 'no' : 'yes';
  return (
    <div className={`status ${status.value}`}>
      <button
        type="button"
        className="status-main"
        disabled={busy}
        title={`לחיצה תשנה ל: ${STATUS[id][next]}`}
        onClick={() => onChange(id, { value: next, note: '' })}
      >
        <span aria-hidden="true">{STATUS_ICON[status.value]}</span>
        <span className="status-label">{statusText(id, status)}</span>
      </button>
      <button
        type="button"
        className="status-more"
        disabled={busy}
        aria-label={`סטטוס ${title} אחר`}
        title="סטטוס אחר"
        onClick={() => {
          setNote(status.value === 'other' ? status.note : '');
          setEditing(true);
        }}
      >
        ✎
      </button>
    </div>
  );
}
