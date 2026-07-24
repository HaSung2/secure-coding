import { useEffect, useState } from 'react';
import { ToastItem, subscribeToast } from '../lib/toast';

export default function ToastHost() {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => subscribeToast(setItems), []);

  return (
    <div className="toast-stack">
      {items.map((t) => (
        <div key={t.id} className={`toast ${t.type}`}>
          <span className="toast-icon">{t.type === 'success' ? '✓' : '⚠'}</span>
          {t.message}
        </div>
      ))}
    </div>
  );
}
