import { VIEW_GROUPS } from '../views.js';
import { REPO_FILES_URL } from '../config.js';

export default function Sidebar({ view, counts, open, onNavigate, onNew }) {
  return (
    <aside className={`sidebar${open ? ' open' : ''}`}>
      <div className="brand">
        <img src="./favicon.svg" alt="" />
        <div>
          <h1>BenderBase</h1>
          <p>RoboBenders</p>
        </div>
      </div>

      <button className="btn primary" onClick={onNew}>+ חלק חדש</button>

      <nav aria-label="תפריט ראשי">
        {VIEW_GROUPS.map((group) => (
          <div key={group.title}>
            <h2>{group.title}</h2>
            {group.items.map((item) => (
              <a key={item.id} href={`#${item.id}`} aria-current={view === item.id ? 'page' : undefined} onClick={onNavigate}>
                <span className="nav-icon" aria-hidden="true">{item.icon}</span>
                <span>{item.label}</span>
                <span className="count">{counts[item.id]}</span>
              </a>
            ))}
          </div>
        ))}
      </nav>

      <a className="repo-link" href={REPO_FILES_URL} target="_blank" rel="noreferrer">
        העותק בריפו ב-GitHub ↗
      </a>
    </aside>
  );
}
