import React from 'react';
import {
  BrandBoxIcon,
  CloseIcon,
  CpuIcon,
  DashboardIcon,
  HistoryIcon,
  KeyIcon,
  LogoutIcon,
  SettingsIcon,
} from './Icons';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', Icon: DashboardIcon },
  { id: 'otp', label: 'OTP Management', Icon: KeyIcon },
  { id: 'history', label: 'Delivery History', Icon: HistoryIcon },
  { id: 'device', label: 'Device Status', Icon: CpuIcon },
  { id: 'settings', label: 'Settings', Icon: SettingsIcon },
];

export default function Sidebar({
  activePage,
  onNavigate,
  onLogout,
  isOnline,
  lockState,
  mobileOpen,
  onCloseMobile,
}) {
  const handleNav = (id) => {
    onNavigate(id);
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && <div className="sidebar-overlay" onClick={onCloseMobile} />}
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`} aria-label="Main navigation">
        <div className="sidebar-brand">
          <div className="brand-mark">
            <BrandBoxIcon size={22} />
          </div>
          <div className="brand-text" style={{ flex: 1 }}>
            <h1>ParcelVault</h1>
            <span>Smart Delivery Box</span>
          </div>
          {mobileOpen && (
            <button
              type="button"
              className="icon-btn"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
            >
              <CloseIcon size={16} />
            </button>
          )}
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              className={`nav-item ${activePage === id ? 'active' : ''}`}
              onClick={() => handleNav(id)}
            >
              <Icon size={18} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="device-mini-card">
            <div className="device-mini-row">
              <span>ESP32 Node</span>
              <span className={`badge ${isOnline ? 'badge-success' : 'badge-danger'}`}>
                <span className={`status-dot ${isOnline ? 'pulse' : ''}`} />
                {isOnline ? 'Online' : 'Offline'}
              </span>
            </div>
            <div className="device-mini-row">
              <span>Door Lock</span>
              <span className={`badge ${lockState === 'unlocked' ? 'badge-warning' : 'badge-neutral'}`}>
                {lockState === 'unlocked' ? 'Unlocked' : 'Locked'}
              </span>
            </div>
          </div>

          <button type="button" className="nav-item danger" onClick={onLogout}>
            <LogoutIcon size={18} />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
}
