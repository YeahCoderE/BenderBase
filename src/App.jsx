import { useCallback, useEffect, useRef, useState } from 'react';
import FilesView from './components/FilesView.jsx';
import Modal from './components/Modal.jsx';
import PartCard from './components/PartCard.jsx';
import PartDetail from './components/PartDetail.jsx';
import PartForm from './components/PartForm.jsx';
import Sidebar from './components/Sidebar.jsx';
import Toasts from './components/Toasts.jsx';
import Viewer3D from './components/Viewer3D.jsx';
import { fileUrl, loadParts, savePart, setDeleted } from './api.js';
import { STATUS, fileKind, statusText } from './config.js';
import { VIEWS } from './views.js';

const byNewest = (a, b) => (b.createdAt || '').localeCompare(a.createdAt || '');
const SORTS = {
  new: { label: 'החדשים קודם', compare: byNewest },
  updated: { label: 'עודכנו לאחרונה', compare: (a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '') },
  name: { label: 'לפי שם', compare: (a, b) => a.name.localeCompare(b.name, 'he') },
};

const readView = () => (VIEWS.some((v) => v.id === location.hash.slice(1)) ? location.hash.slice(1) : 'all');

// A choice that is remembered on this device.
function useStored(key, fallback, allowed) {
  const [value, setValue] = useState(() => {
    const saved = localStorage.getItem(key);
    return allowed.includes(saved) ? saved : fallback;
  });
  const store = (next) => {
    localStorage.setItem(key, next);
    setValue(next);
  };
  return [value, store];
}

function Stat({ label, value, total, href }) {
  return (
    <a className="stat" href={href}>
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
    </a>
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
  const [toasts, setToasts] = useState([]);
  const [layout, setLayout] = useStored('benderbase.layout', window.innerWidth < 520 ? 'list' : 'grid', ['grid', 'list']);
  const [sort, setSort] = useStored('benderbase.sort', 'new', Object.keys(SORTS));
  const searchRef = useRef(null);
  const toastId = useRef(0);

  const closeToast = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), []);
  const showToast = (text, { undo, error: failed } = {}) => {
    const id = ++toastId.current;
    setToasts((list) => [...list.slice(-2), { id, text, undo, error: failed }]);
    // Messages that offer an undo stay longer.
    setTimeout(() => closeToast(id), undo ? 15000 : 6000);
  };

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

  // Show other people's changes when coming back to the tab.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && !busy.size) loadParts().then(setParts).catch(() => {});
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [busy]);

  useEffect(() => {
    const onHash = () => setView(readView());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const closeModal = useCallback(() => setModal(null), []);
  const openForm = (extra = {}) => {
    setMenuOpen(false);
    setModal({ type: 'form', key: Date.now(), ...extra });
  };

  // Shortcuts use key codes, so they also work with a Hebrew keyboard layout.
  useEffect(() => {
    const onKey = (e) => {
      if (modal || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select')) return;
      if (e.code === 'KeyN') {
        e.preventDefault();
        openForm();
      }
      if (e.code === 'Slash') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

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

  const upsert = (saved) => setParts((list) => [saved, ...list.filter((p) => p.id !== saved.id)].sort(byNewest));
  const patch = (id, fields) => setParts((list) => list.map((p) => (p.id === id ? { ...p, ...fields } : p)));
  const setPartBusy = (id, on) =>
    setBusy((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  // The new status shows at once and is rolled back if saving fails.
  async function changeStatus(part, key, next, undoable = true) {
    const previous = part[key];
    if (previous.value === next.value && previous.note === next.note) return;
    patch(part.id, { [key]: next });
    setPartBusy(part.id, true);
    try {
      const saved = await savePart({ id: part.id, changes: { [key]: next } });
      upsert(saved);
      if (undoable) {
        showToast(`${part.name}: ${statusText(key, next)} (${STATUS[key].title})`, {
          undo: () => changeStatus(saved, key, previous, false),
        });
      }
    } catch (err) {
      patch(part.id, { [key]: previous });
      showToast(err.message, { error: true });
    } finally {
      setPartBusy(part.id, false);
    }
  }

  async function restore(part) {
    try {
      await setDeleted(part, false);
      upsert(part);
      showToast(`״${part.name}״ שוחזר`);
    } catch (err) {
      showToast(err.message, { error: true });
    }
  }

  async function remove(part) {
    setModal(null);
    setParts((list) => list.filter((p) => p.id !== part.id));
    try {
      await setDeleted(part, true);
      showToast(`״${part.name}״ נמחק`, { undo: () => restore(part) });
    } catch (err) {
      upsert(part);
      showToast(err.message, { error: true });
    }
  }

  const files = parts.flatMap((part) =>
    [...part.models, ...part.images].map((file) => ({ ...file, part, kind: fileKind(file.path) })),
  );
  const listFor = (v) => (v.files ? files : parts).filter(v.match);
  const counts = Object.fromEntries(VIEWS.map((v) => [v.id, listFor(v).length]));
  const current = VIEWS.find((v) => v.id === view);
  const query = search.trim().toLowerCase();
  const compare = SORTS[sort].compare;
  const visible = listFor(current)
    .filter((item) => {
      const text = current.files ? `${item.name} ${item.part.name}` : `${item.name} ${item.description}`;
      return !query || text.toLowerCase().includes(query);
    })
    .sort(current.files && sort !== 'name' ? (a, b) => compare(a.part, b.part) : compare);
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
            <input
              ref={searchRef}
              type="search"
              placeholder="חיפוש  ( / )"
              aria-label="חיפוש"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && (setSearch(''), e.target.blur())}
            />
            <select aria-label="מיון" value={sort} onChange={(e) => setSort(e.target.value)}>
              {Object.entries(SORTS).map(([key, { label }]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
            {!current.files && (
              <div className="toggle" role="group" aria-label="תצוגה">
                <button aria-pressed={layout === 'grid'} onClick={() => setLayout('grid')} title="תצוגת כרטיסים" aria-label="תצוגת כרטיסים">▦</button>
                <button aria-pressed={layout === 'list'} onClick={() => setLayout('list')} title="תצוגת רשימה" aria-label="תצוגת רשימה">☰</button>
              </div>
            )}
            <button className="btn" onClick={refresh} disabled={loading} title="רענון" aria-label="רענון">
              <span className={loading ? 'spin' : ''}>↻</span>
            </button>
          </div>

          {view === 'all' && (
            <section className="stats" aria-label="סיכום">
              <Stat href="#all" label="סה״כ חלקים" value={parts.length} />
              <Stat href="#made" label="יוצרו" value={count((p) => p.made.value === 'yes')} total={parts.length} />
              <Stat href="#printed" label="הודפסו" value={count((p) => p.printed.value === 'yes')} total={parts.length} />
              <Stat href="#files" label="קבצים" value={files.length} />
            </section>
          )}

          {error && <p className="error banner" role="alert">{error}</p>}

          {loading && !parts.length ? (
            <div className="grid" aria-label="טוען">
              {[1, 2, 3].map((i) => <div key={i} className="skeleton" />)}
            </div>
          ) : visible.length === 0 ? (
            <div className="empty">
              {query ? (
                <>
                  <p>אין תוצאות ל״{search.trim()}״.</p>
                  <button className="btn" onClick={() => setSearch('')}>ניקוי החיפוש</button>
                </>
              ) : (
                <>
                  <p>אין כאן כלום עדיין. אפשר לגרור קבצים לכל מקום בדף.</p>
                  <button className="btn primary" onClick={() => openForm()}>+ חלק חדש</button>
                </>
              )}
            </div>
          ) : current.files ? (
            <FilesView files={visible} onOpenPart={openPart} onPreview={(file) => setModal({ type: 'preview', file })} />
          ) : (
            <div className={`grid ${layout}`}>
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
          key={modal.key}
          part={modal.part}
          initialFiles={modal.files}
          onClose={closeModal}
          onSaved={(saved, another) => {
            upsert(saved);
            showToast(`״${saved.name}״ נשמר`);
            if (another) openForm();
            else setModal(null);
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
          onStatus={(key, value) => changeStatus(opened, key, value)}
          onEdit={() => openForm({ part: opened })}
          onDelete={() => remove(opened)}
        />
      )}

      <Toasts items={toasts} onClose={closeToast} />
    </div>
  );
}
