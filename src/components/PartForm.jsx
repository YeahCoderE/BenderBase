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

export default function PartForm({ part, initialFiles, onSaved, onClose }) {
  const empty = { value: 'no', note: '' };
  const [name, setName] = useState(part?.name ?? '');
  const [description, setDescription] = useState(part?.description ?? '');
  const [made, setMade] = useState(part?.made ?? empty);
  const [printed, setPrinted] = useState(part?.printed ?? empty);
  const [files, setFiles] = useState([]);
  const [removed, setRemoved] = useState([]);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [leaving, setLeaving] = useState(false);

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
    // A pasted screenshot is called image.png, which is not a useful part name.
    if (accepted[0].name !== 'image.png') setName((current) => current || accepted[0].name.replace(/\.[^.]+$/, ''));
  }

  useEffect(() => {
    const onPaste = (e) => {
      const pasted = [...(e.clipboardData?.files ?? [])];
      if (!pasted.length) return;
      e.preventDefault();
      addFiles(pasted);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  });

  useEffect(() => {
    if (initialFiles?.length) addFiles(initialFiles);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // StrictMode runs effects twice in development, so drop exact duplicates.
  const newFiles = [...new Set(files)];

  async function submit(e) {
    e.preventDefault();
    const another = e.nativeEvent.submitter?.value === 'another';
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
      onSaved(saved, another);
    } catch (err) {
      setError(err.message);
      setProgress('');
    }
  }

  const busy = Boolean(progress);
  const existing = part ? [...part.images, ...part.models] : [];

  const changed = (value, original) => JSON.stringify(value) !== JSON.stringify(original);
  const dirty =
    name !== (part?.name ?? '') ||
    description !== (part?.description ?? '') ||
    changed(made, part?.made ?? empty) ||
    changed(printed, part?.printed ?? empty) ||
    files.length > 0 ||
    removed.length > 0;
  const requestClose = () => {
    if (busy) return;
    if (dirty) setLeaving(true);
    else onClose();
  };

  return (
    <Modal title={part ? 'עריכת חלק' : 'חלק חדש'} onClose={requestClose}>
      <form
        onSubmit={submit}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) e.currentTarget.requestSubmit();
        }}
      >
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
          <span>או לחצו לבחירה, או הדביקו תמונה עם Ctrl+V · STL, 3MF, STEP ועוד · עד {MAX_FILE_MB}MB</span>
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
        {leaving ? (
          <div className="actions sticky" role="alert">
            <strong>יש שינויים שלא נשמרו.</strong>
            <button type="button" className="btn primary" onClick={() => setLeaving(false)}>להמשיך לערוך</button>
            <button type="button" className="btn danger" onClick={onClose}>לצאת בלי לשמור</button>
          </div>
        ) : (
          <div className="actions sticky">
            <button className="btn primary" disabled={busy || !name.trim()} title="Ctrl+Enter">{busy ? progress : 'שמירה'}</button>
            {!part && (
              <button className="btn" value="another" disabled={busy || !name.trim()}>שמירה והוספת עוד</button>
            )}
            <button type="button" className="btn" onClick={requestClose} disabled={busy}>ביטול</button>
          </div>
        )}
      </form>
    </Modal>
  );
}
