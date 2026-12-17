import { useCallback, useEffect, useState } from 'react';
import FilesView from './components/FilesView.jsx';
import Modal from './components/Modal.jsx';
import PartCard from './components/PartCard.jsx';
import PartDetail from './components/PartDetail.jsx';
import PartForm from './components/PartForm.jsx';
import Sidebar from './components/Sidebar.jsx';
import Viewer3D from './components/Viewer3D.jsx';
import { deletePart, fileUrl, loadParts, savePart } from './api.js';
import { fileKind } from './config.js';
import { VIEWS } from './views.js';

const byNewest = (a, b) => (b.createdAt || '').localeCompare(a.createdAt || '');
const readView = () => (VIEWS.some((v) => v.id === location.hash.slice(1)) ? location.hash.slice(1) : 'all');

function Stat({ label, value, total }) {
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <span className="stat-value">
        {value}
        {total !== undefined && <small> / {total}</small>}
      </span>
      {total !== undefined && (
        <div className="meter" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={total} aria-valuenow={value}>
          <div style={{ width: `${total ? (value / total) * 100 : 0}%` }} />
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [parts, setParts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [view, setView] = useState(readView);
  const [menuOpen, setMenuOpen] = useState(false);
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(() => new Set());

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setParts(await loadParts());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    localStorage.removeItem('benderbase.token'); // left over from the version that had a login
    refresh();
  }, [refresh]);

  useEffect(() => {
    const onHash = () => setView(readView());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const closeModal = useCallback(() => setModal(null), []);
  const openForm = (extra = {}) => {
    setMenuOpen(false);
    setModal({ type: 'form', ...extra });
  };

  // Dropping files anywhere on the dashboard starts a new part.
  useEffect(() => {
    const hasFiles = (e) => e.dataTransfer?.types.includes('Files');
    const over = (e) => hasFiles(e) && e.preventDefault();
    const drop = (e) => {
      if (!hasFiles(e)) return;
      const alreadyHandled = e.defaultPrevented;
      e.preventDefault();
      if (alreadyHandled || modal) return;
      openForm({ files: [...e.dataTransfer.files] });
    };
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragover', over);
      window.removeEventListener('drop', drop);
    };
  });

  const upsert = (saved) =>
    setParts((list) => [saved, ...list.filter((p) => p.id !== saved.id)].sort(byNewest));
  const setPartBusy = (id, on) =>
    setBusy((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  async function changeStatus(part, key, value) {
    // "Other" needs a description, so it goes through the form.
    if (value === 'other') return openForm({ part, preset: { [key]: { value, note: part[key].note } } });
    setPartBusy(part.id, true);
    setError('');
    try {
      upsert(await savePart({ id: part.id, changes: { [key]: { value, note: '' } } }));
    } catch (err) {
      setError(err.message);
    } finally {
      setPartBusy(part.id, false);
    }
  }

  async function remove(part) {
    if (!window.confirm(`למחוק את "${part.name}"?`)) return;
    setPartBusy(part.id, true);
    try {
      await deletePart(part);
      setParts((list) => list.filter((p) => p.id !== part.id));
      setModal(null);
    } catch (err) {
      setModal(null);
      setError(err.message);
    } finally {
      setPartBusy(part.id, false);
    }
  }

  const files = parts.flatMap((part) =>
    [...part.models, ...part.images].map((file) => ({ ...file, part, kind: fileKind(file.path) })),
  );
  const listFor = (v) => (v.files ? files : parts).filter(v.match);
  const counts = Object.fromEntries(VIEWS.map((v) => [v.id, listFor(v).length]));
  const current = VIEWS.find((v) => v.id === view);
  const query = search.trim().toLowerCase();
  const visible = listFor(current).filter((item) => {
    const text = current.files ? `${item.name} ${item.part.name}` : `${item.name} ${item.description}`;
    return !query || text.toLowerCase().includes(query);
  });
  const count = (fn) => parts.filter(fn).length;
  const opened = modal?.type === 'detail' && parts.find((p) => p.id === modal.id);
  const openPart = (id) => setModal({ type: 'detail', id });

  return (
    <div className="layout">
      <Sidebar view={view} counts={counts} open={menuOpen} onNavigate={() => setMenuOpen(false)} onNew={() => openForm()} />
      {menuOpen && <div className="backdrop" onClick={() => setMenuOpen(false)} />}

      <div className="content">
        <div className="mobile-bar">
          <button className="btn" onClick={() => setMenuOpen(true)} aria-label="פתיחת התפריט">☰</button>
          <strong>BenderBase</strong>
          <button className="btn primary" onClick={() => openForm()} aria-label="חלק חדש">+</button>
        </div>

        <main>
          <div className="page-head">
            <h2>{current.label}</h2>
            <input type="search" placeholder="חיפוש" aria-label="חיפוש" value={search} onChange={(e) => setSearch(e.target.value)} />
            <button className="btn" onClick={refresh} disabled={loading}>{loading ? 'טוען…' : 'רענון'}</button>
          </div>

          {view === 'all' && (
            <section className="stats" aria-label="סיכום">
              <Stat label="סה״כ חלקים" value={parts.length} />
              <Stat label="יוצרו" value={count((p) => p.made.value === 'yes')} total={parts.length} />
              <Stat label="הודפסו" value={count((p) => p.printed.value === 'yes')} total={parts.length} />
              <Stat label="קבצים" value={files.length} />
            </section>
          )}

          {error && <p className="error banner" role="alert">{error}</p>}

          {visible.length === 0 ? (
            !loading && (
              <div className="empty">
                <p>{query ? 'אין תוצאות לחיפוש.' : 'אין כאן כלום עדיין. גררו לכאן קובץ או לחצו על ״חלק חדש״.'}</p>
              </div>
            )
          ) : current.files ? (
            <FilesView files={visible} onOpenPart={openPart} onPreview={(file) => setModal({ type: 'preview', file })} />
          ) : (
            <div className="grid">
              {visible.map((part) => (
                <PartCard
                  key={part.id}
                  part={part}
                  busy={busy.has(part.id)}
                  onOpen={() => openPart(part.id)}
                  onStatus={(key, value) => changeStatus(part, key, value)}
                />
              ))}
            </div>
          )}
        </main>
      </div>

      {modal?.type === 'form' && (
        <PartForm
          part={modal.part}
          preset={modal.preset}
          initialFiles={modal.files}
          onClose={closeModal}
          onSaved={(saved) => {
            upsert(saved);
            setModal(null);
          }}
        />
      )}
      {modal?.type === 'preview' && (
        <Modal title={modal.file.name} onClose={closeModal} wide>
          {modal.file.kind === 'image' ? (
            <img className="photo" src={fileUrl(modal.file.path)} alt={modal.file.name} />
          ) : (
            <Viewer3D file={modal.file} />
          )}
        </Modal>
      )}
      {opened && (
        <PartDetail
          part={opened}
          busy={busy.has(opened.id)}
          onClose={closeModal}
          onEdit={() => openForm({ part: opened })}
          onDelete={() => remove(opened)}
        />
      )}
    </div>
  );
}
