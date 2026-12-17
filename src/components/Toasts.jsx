export default function Toasts({ items, onClose }) {
  return (
    <div className="toasts" aria-live="polite">
      {items.map((toast) => (
        <div key={toast.id} className={`toast${toast.error ? ' failed' : ''}`}>
          <span>{toast.text}</span>
          {toast.undo && (
            <button
              className="btn small"
              onClick={() => {
                onClose(toast.id);
                toast.undo();
              }}
            >
              ביטול
            </button>
          )}
          <button className="icon-btn" onClick={() => onClose(toast.id)} aria-label="סגירת ההודעה">✕</button>
        </div>
      ))}
    </div>
  );
}
