import React, { useState } from 'react';
import { AlertIcon, CheckIcon, LogoutIcon, MonitorIcon, MoonIcon, SunIcon } from '../components/Icons';
import { getFirebaseSummary } from '../services/firebaseClient';
import { updateOwnerPassword } from '../services/parcelService';

const THEME_OPTIONS = [
  { id: 'light', label: 'Light Mode', Icon: SunIcon },
  { id: 'dark', label: 'Dark Mode', Icon: MoonIcon },
  { id: 'system', label: 'System Default', Icon: MonitorIcon },
];

export default function SettingsPage({
  themePreference,
  onChangeTheme,
  session,
  onSessionUpdated,
  onLogout,
}) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const fbSummary = getFirebaseSummary();

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setSaving(true);
    try {
      const updated = await updateOwnerPassword(session, currentPassword, newPassword);
      if (updated && updated.idToken) {
        onSessionUpdated(updated);
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccess('Password updated successfully.');
    } catch (err) {
      setError(err.message || 'Unable to update password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="two-col-grid">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Appearance</h2>
              <p className="card-subtitle">Saved locally and applied across all screens</p>
            </div>
          </div>

          <div className="theme-grid" role="radiogroup" aria-label="Theme preference">
            {THEME_OPTIONS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={themePreference === id}
                className={`theme-option ${themePreference === id ? 'active' : ''}`}
                onClick={() => onChangeTheme(id)}
              >
                <Icon size={20} />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Account Settings</h2>
              <p className="card-subtitle">Manage owner credentials and session</p>
            </div>
          </div>

          <div className="info-row" style={{ marginBottom: 14 }}>
            <span className="info-key">Signed-In Owner Email</span>
            <span className="info-val">{session?.email}</span>
          </div>

          {error && (
            <div className="alert-banner danger" style={{ marginBottom: 12 }} role="alert">
              <AlertIcon size={18} />
              <div className="alert-body">{error}</div>
            </div>
          )}

          {success && (
            <div className="alert-banner success" style={{ marginBottom: 12 }} role="status">
              <CheckIcon size={18} />
              <div className="alert-body">{success}</div>
            </div>
          )}

          <form onSubmit={handlePasswordChange} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {session?.mode === 'demo' && (
              <div className="form-group">
                <label className="form-label" htmlFor="curr-pw">
                  Current Password
                </label>
                <input
                  id="curr-pw"
                  type="password"
                  className="form-input"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="new-pw">
                New Password
              </label>
              <input
                id="new-pw"
                type="password"
                className="form-input"
                placeholder="Minimum 6 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="confirm-pw">
                Confirm New Password
              </label>
              <input
                id="confirm-pw"
                type="password"
                className="form-input"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 4 }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Updating...' : 'Change Password'}
              </button>
              <button type="button" className="btn btn-danger" onClick={onLogout}>
                <LogoutIcon size={16} />
                Logout
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="card" style={{ alignSelf: 'start' }}>
        <div className="card-header">
          <div>
            <h2 className="card-title">About Application</h2>
            <p className="card-subtitle">System architecture & project details</p>
          </div>
          <span className="badge badge-brand">v1.0.0</span>
        </div>

        <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 16 }}>
          <strong>ParcelVault (Smart Parcel Delivery Box)</strong> is an IoT-based parcel receiving and remote
          monitoring system enabling homeowners to receive deliveries securely when away from home using
          ESP32-generated one-time passwords.
        </p>

        <div className="info-list">
          <div className="info-row">
            <span className="info-key">Application Name</span>
            <span className="info-val">ParcelVault Web App</span>
          </div>
          <div className="info-row">
            <span className="info-key">Version</span>
            <span className="info-val mono">1.0.0</span>
          </div>
          <div className="info-row">
            <span className="info-key">Frontend Stack</span>
            <span className="info-val">HTML5, CSS3, JavaScript (React + Vite)</span>
          </div>
          <div className="info-row">
            <span className="info-key">Backend & Auth</span>
            <span className="info-val">Firebase Realtime Database & Auth</span>
          </div>
          <div className="info-row">
            <span className="info-key">Hardware Controller</span>
            <span className="info-val">ESP32 + 4×4 Keypad + 16×2 LCD + 12V Lock</span>
          </div>
          <div className="info-row">
            <span className="info-key">Database Connection</span>
            <span className="info-val">{fbSummary.configured ? fbSummary.projectId : 'Demo Simulator Mode'}</span>
          </div>
          <div className="info-row">
            <span className="info-key">Project Team</span>
            <span className="info-val">Smart Parcel Delivery Box IoT Team</span>
          </div>
        </div>
      </div>
    </div>
  );
}
