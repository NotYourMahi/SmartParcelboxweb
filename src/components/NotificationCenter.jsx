import React, { useEffect, useRef, useState } from 'react';
import { BellIcon, CloseIcon } from './Icons';
import { formatRelativeTime } from '../utils/formatters';

export function NotificationBell({ notifications, onMarkAllRead, onClearAll }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    if (!open) return undefined;
    const handleClickOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  const toggleOpen = () => {
    const next = !open;
    setOpen(next);
    if (next && unreadCount > 0) {
      onMarkAllRead();
    }
  };

  return (
    <div className="notif-wrapper" ref={wrapRef}>
      <button
        type="button"
        className="icon-btn"
        onClick={toggleOpen}
        aria-label="Notifications"
        aria-expanded={open}
      >
        <BellIcon size={18} />
        {unreadCount > 0 && <span className="notif-count">{unreadCount > 9 ? '9+' : unreadCount}</span>}
      </button>

      {open && (
        <div className="notif-popover" role="region" aria-label="Activity notifications">
          <div className="notif-popover-header">
            <span>Alerts & Notifications</span>
            {notifications.length > 0 && (
              <button type="button" className="link-btn" onClick={onClearAll}>
                Clear all
              </button>
            )}
          </div>

          <div className="notif-list">
            {notifications.length === 0 ? (
              <div style={{ padding: '24px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
                No alerts yet. Real-time OTP, delivery, and ESP32 events will appear here.
              </div>
            ) : (
              notifications.map((n) => (
                <div key={n.id} className={`notif-item ${n.read ? '' : 'unread'}`}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <strong style={{ fontSize: 13 }}>{n.title}</strong>
                    <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {formatRelativeTime(n.createdAt)}
                    </span>
                  </div>
                  <span style={{ color: 'var(--text-secondary)', fontSize: 12.5 }}>{n.message}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function ToastStack({ toasts, onDismiss }) {
  if (toasts.length === 0) return null;
  return (
    <div className="toast-stack" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast-card ${t.tone || 'info'}`} role="status">
          <div style={{ minWidth: 0 }}>
            <strong style={{ display: 'block', fontSize: 13.5, marginBottom: 2 }}>{t.title}</strong>
            <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{t.message}</span>
          </div>
          <button
            type="button"
            className="input-action-btn"
            style={{ position: 'static', flexShrink: 0 }}
            onClick={() => onDismiss(t.id)}
            aria-label="Dismiss notification"
          >
            <CloseIcon size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}
