import { useState } from 'react';
import Modal from './Modal.jsx';
import { signIn, storeToken } from '../github.js';
import { OWNER, REPO } from '../config.js';

export default function TokenDialog({ user, onSignedIn, onSignOut, onClose }) {
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const login = await signIn(value.trim());
      storeToken(value.trim());
      onSignedIn(value.trim(), login);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  if (user) {
    return (
      <Modal title="החשבון שלי" onClose={onClose}>
        <p>מחוברים בתור <strong dir="ltr">{user}</strong>.</p>
        <div className="actions">
          <button type="button" className="btn danger" onClick={onSignOut}>התנתקות</button>
          <button type="button" className="btn" onClick={onClose}>סגירה</button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="התחברות כדי להעלות ולערוך" onClose={onClose}>
      <p>כדי לשמור קבצים בריפו <strong dir="ltr">{OWNER}/{REPO}</strong> צריך טוקן של GitHub.</p>
      <ul className="help">
        <li>
          <strong>בעל הריפו:</strong>{' '}
          <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">
            יצירת Fine-grained token
          </a>
          , רק לריפו {REPO}, עם ההרשאה <span dir="ltr">Contents: Read and write</span>.
        </li>
        <li>
          <strong>חברי צוות:</strong> קודם מוסיפים אתכם כשותפים (Collaborators) בריפו, ואז{' '}
          <a
            href="https://github.com/settings/tokens/new?scopes=public_repo&description=BenderBase"
            target="_blank"
            rel="noreferrer"
          >
            יוצרים Classic token
          </a>{' '}
          עם <span dir="ltr">public_repo</span>. שימו לב: הוא נותן כתיבה לכל הריפואים הציבוריים שלכם.
        </li>
      </ul>
      <form onSubmit={submit}>
        <label className="field">
          <span>טוקן</span>
          <input
            type="password"
            dir="ltr"
            autoComplete="off"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            required
            autoFocus
          />
        </label>
        <p className="hint">הטוקן נשמר רק בדפדפן הזה. במחשב משותף — להתנתק בסוף.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button className="btn primary" disabled={busy}>{busy ? 'בודק…' : 'התחברות'}</button>
          <button type="button" className="btn" onClick={onClose}>ביטול</button>
        </div>
      </form>
    </Modal>
  );
}
