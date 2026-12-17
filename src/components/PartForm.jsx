import { useEffect, useState } from 'react';
import Modal from './Modal.jsx';
import { savePart } from '../api.js';
import { IMAGE_EXT, MODEL_EXT, MAX_FILE_MB, MAX_FILES_PER_PART, STATUS, STATUS_ICON, fileKind, formatSize } from '../config.js';

const ACCEPT = [...IMAGE_EXT, ...MODEL_EXT].map((e) => `.${e}`).join(',');

function LocalThumb({ file }) {
  const [url, setUrl] = useState();
  useEffect(() => {
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url ? <img src={url} alt="" /> : null;
}

function StatusField({ id, value, onChange }) {
  const labels = { yes: STATUS[id].yes, no: STATUS[id].no, other: 'אחר' };
  return (
    <fieldset className="field">
      <legend>{STATUS[id].title}</legend>
      <div className="segmented">
        {['no', 'yes', 'other'].map((option) => (
          <label key={option} className={value.value === option ? `on ${option}` : ''}>
            <input
              type="radio"
              name={id}
              checked={value.value === option}
              onChange={() => onChange({ ...value, value: option })}
            />
            <span aria-hidden="true">{STATUS_ICON[option]}</span> {labels[option]}
          </label>
        ))}
      </div>
      {value.value === 'other' && (
        <input
          placeholder="למשל: בתהליך"
          aria-label={`פירוט סטטוס ${STATUS[id].title}`}
          value={value.note}
          maxLength={40}
          onChange={(e) => onChange({ ...value, note: e.target.value })}
        />
      )}
    </fieldset>
  );
}

export default function PartForm({ part, preset, initialFiles, onSaved, onClose }) {
  const empty = { value: 'no', note: '' };
  const [name, setName] = useState(part?.name ?? '');
  const [description, setDescription] = useState(part?.description ?? '');
  const [made, setMade] = useState(preset?.made ?? part?.made ?? empty);
  const [printed, setPrinted] = useState(preset?.printed ?? part?.printed ?? empty);
  const [files, setFiles] = useState([]);
  const [removed, setRemoved] = useState([]);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');

  function addFiles(list) {
    const rejected = [];
    const accepted = [...list].filter((file) => {
      if (!fileKind(file.name)) rejected.push(`${file.name} — סוג קובץ לא נתמך`);
      else if (file.size > MAX_FILE_MB * 1024 * 1024) rejected.push(`${file.name} — גדול מ-${MAX_FILE_MB}MB`);
      else return true;
      return false;
    });
    setError(rejected.join(' · '));
    if (!accepted.length) return;
    setFiles((current) => [...current, ...accepted]);
    setName((current) => current || accepted[0].name.replace(/\.[^.]+$/, ''));
  }

  useEffect(() => {
    if (initialFiles?.length) addFiles(initialFiles);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // StrictMode runs effects twice in development, so drop exact duplicates.
  const newFiles = [...new Set(files)];

  async function submit(e) {
    e.preventDefault();
    const fields = { name: name.trim(), description: description.trim(), made, printed };
    // When editing, send only what changed so other people's updates are not overwritten.
    const changes = part
      ? Object.fromEntries(Object.entries(fields).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(part[k])))
      : fields;
    const total = (part ? part.images.length + part.models.length : 0) - removed.length + newFiles.length;
    if (total > MAX_FILES_PER_PART) return setError(`אפשר עד ${MAX_FILES_PER_PART} קבצים לחלק.`);
    setError('');
    setProgress('שומר…');
    try {
      const saved = await savePart({
        id: part?.id,
        changes,
        newFiles,
        removedPaths: removed,
        onProgress: setProgress,
      });
      onSaved(saved);
    } catch (err) {
      setError(err.message);
      setProgress('');
    }
  }

  const busy = Boolean(progress);
  const existing = part ? [...part.images, ...part.models] : [];

  return (
    <Modal title={part ? 'עריכת חלק' : 'חלק חדש'} onClose={busy ? () => {} : onClose}>
      <form onSubmit={submit}>
        <label className="field">
          <span>שם החלק</span>
          <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} autoFocus />
        </label>
        <label className="field">
          <span>תיאור</span>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
        </label>
        <div className="two">
          <StatusField id="made" value={made} onChange={setMade} />
          <StatusField id="printed" value={printed} onChange={setPrinted} />
        </div>

        <label
          className={`dropzone${dragging ? ' dragging' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            addFiles(e.dataTransfer.files);
          }}
        >
          <input
            type="file"
            multiple
            accept={ACCEPT}
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <strong>גררו לכאן תמונות וקבצי תלת-ממד</strong>
          <span>או לחצו לבחירה · STL, 3MF, OBJ, GLB, STEP ועוד · עד {MAX_FILE_MB}MB לקובץ</span>
        </label>

        {(existing.length > 0 || newFiles.length > 0) && (
          <ul className="files">
            {existing.map((file) => {
              const gone = removed.includes(file.path);
              return (
                <li key={file.path} className={gone ? 'gone' : ''}>
                  <span className="file-name">{file.name}</span>
                  <span className="file-size">{formatSize(file.size)}</span>
                  <button
                    type="button"
                    className="btn small"
                    onClick={() =>
                      setRemoved(gone ? removed.filter((p) => p !== file.path) : [...removed, file.path])
                    }
                  >
                    {gone ? 'ביטול הסרה' : 'הסרה'}
                  </button>
                </li>
              );
            })}
            {newFiles.map((file, i) => (
              <li key={`${file.name}-${i}`}>
                {fileKind(file.name) === 'image' && <LocalThumb file={file} />}
                <span className="file-name">{file.name}</span>
                <span className="file-size">{formatSize(file.size)} · חדש</span>
                <button type="button" className="btn small" onClick={() => setFiles(files.filter((f) => f !== file))}>
                  הסרה
                </button>
              </li>
            ))}
          </ul>
        )}

        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button className="btn primary" disabled={busy || !name.trim()}>{busy ? progress : 'שמירה'}</button>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>ביטול</button>
        </div>
      </form>
    </Modal>
  );
}
