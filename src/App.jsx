import { useCallback, useEffect, useState } from 'react';
import PartCard from './components/PartCard.jsx';
import PartDetail from './components/PartDetail.jsx';
import PartForm from './components/PartForm.jsx';
import TokenDialog from './components/TokenDialog.jsx';
import { deletePart, getToken, loadParts, savePart, signIn, storeToken } from './github.js';
import { OWNER, REPO, STATUS } from './config.js';

const byNewest = (a, b) => (b.createdAt || '').localeCompare(a.createdAt || '');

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
  const [token, setTokenState] = useState(getToken);
  const [user, setUser] = useState('');
  const [parts, setParts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ made: '', printed: '' });
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(() => new Set());

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const current = getToken();
      const result = await loadParts(current).catch((err) => {
        if (current && err.status === 401) return loadParts('');
        throw err;
      });
      setParts(result.parts.sort(byNewest));
      if (result.failed) setError(`${result.failed} חלקים לא נטענו. נסו לרענן.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!token) return;
    signIn(token)
      .then(setUser)
      .catch((err) => {
        setError(err.message);
        if (err.status === 401) {
          storeToken('');
          setTokenState('');
        }
      });
  }, [token]);

  const closeModal = useCallback(() => setModal(null), []);
  const openForm = (extra = {}) => setModal(token ? { type: 'form', ...extra } : { type: 'token' });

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
    if (!token) return setModal({ type: 'token' });
    // "Other" needs a description, so it goes through the form.
    if (value === 'other') return openForm({ part, preset: { [key]: { value, note: part[key].note } } });
    setPartBusy(part.id, true);
    setError('');
    try {
      upsert(await savePart(token, { id: part.id, changes: { [key]: { value, note: '' } }, author: user }));
    } catch (err) {
      setError(err.message);
    } finally {
      setPartBusy(part.id, false);
    }
  }

  async function remove(part) {
    if (!window.confirm(`למחוק את "${part.name}" וכל הקבצים שלו?`)) return;
    setPartBusy(part.id, true);
    try {
      await deletePart(token, part);
      setParts((list) => list.filter((p) => p.id !== part.id));
      setModal(null);
    } catch (err) {
      setModal(null);
      setError(err.message);
    } finally {
      setPartBusy(part.id, false);
    }
  }

  const query = search.trim().toLowerCase();
  const visible = parts.filter(
    (p) =>
      (!query || `${p.name} ${p.description}`.toLowerCase().includes(query)) &&
      Object.entries(filters).every(([key, value]) => !value || p[key].value === value),
  );
  const count = (fn) => parts.filter(fn).length;
  const opened = modal?.type === 'detail' && parts.find((p) => p.id === modal.id);

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <img src="./favicon.svg" alt="" />
          <div>
            <h1>BenderBase</h1>
            <p>ניהול החלקים של RoboBenders</p>
          </div>
        </div>
        <div className="top-actions">
          <a className="btn" href={`https://github.com/${OWNER}/${REPO}/tree/main/data/parts`} target="_blank" rel="noreferrer">
            הקבצים בריפו
          </a>
          <button className="btn" onClick={() => setModal({ type: 'token' })}>
            {user ? <span dir="ltr">{user}</span> : 'התחברות'}
          </button>
          <button className="btn primary" onClick={() => openForm()}>+ חלק חדש</button>
        </div>
      </header>

      <main>
        <section className="stats" aria-label="סיכום">
          <Stat label="סה״כ חלקים" value={parts.length} />
          <Stat label="יוצרו" value={count((p) => p.made.value === 'yes')} total={parts.length} />
          <Stat label="הודפסו" value={count((p) => p.printed.value === 'yes')} total={parts.length} />
          <Stat label="בסטטוס ״אחר״" value={count((p) => p.made.value === 'other' || p.printed.value === 'other')} />
        </section>

        <div className="toolbar">
          <input type="search" placeholder="חיפוש לפי שם או תיאור" aria-label="חיפוש" value={search} onChange={(e) => setSearch(e.target.value)} />
          {Object.entries(STATUS).map(([key, status]) => (
            <select key={key} aria-label={`סינון לפי ${status.title}`} value={filters[key]} onChange={(e) => setFilters({ ...filters, [key]: e.target.value })}>
              <option value="">{status.title}: הכל</option>
              <option value="yes">{status.yes}</option>
              <option value="no">{status.no}</option>
              <option value="other">אחר</option>
            </select>
          ))}
          <button className="btn" onClick={refresh} disabled={loading}>{loading ? 'טוען…' : 'רענון'}</button>
        </div>

        {error && <p className="error banner" role="alert">{error}</p>}

        {visible.length > 0 ? (
          <div className="grid">
            {visible.map((part) => (
              <PartCard
                key={part.id}
                part={part}
                busy={busy.has(part.id)}
                onOpen={() => setModal({ type: 'detail', id: part.id })}
                onStatus={(key, value) => changeStatus(part, key, value)}
              />
            ))}
          </div>
        ) : (
          !loading && (
            <div className="empty">
              <p>{parts.length ? 'אין חלקים שמתאימים לסינון.' : 'עדיין אין חלקים. גררו לכאן קובץ או לחצו על ״חלק חדש״.'}</p>
            </div>
          )
        )}
      </main>

      {modal?.type === 'token' && (
        <TokenDialog
          user={user}
          onClose={closeModal}
          onSignedIn={(value, login) => {
            setTokenState(value);
            setUser(login);
            setModal(null);
          }}
          onSignOut={() => {
            storeToken('');
            setTokenState('');
            setUser('');
            setModal(null);
          }}
        />
      )}
      {modal?.type === 'form' && (
        <PartForm
          part={modal.part}
          preset={modal.preset}
          initialFiles={modal.files}
          token={token}
          user={user}
          onClose={closeModal}
          onSaved={(saved) => {
            upsert(saved);
            setModal(null);
          }}
        />
      )}
      {opened && (
        <PartDetail
          part={opened}
          canEdit={Boolean(token)}
          busy={busy.has(opened.id)}
          onClose={closeModal}
          onEdit={() => setModal({ type: 'form', part: opened })}
          onDelete={() => remove(opened)}
        />
      )}
    </>
  );
}
