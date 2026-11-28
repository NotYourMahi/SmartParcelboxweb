import React, { useState } from 'react';
import { AlertIcon, BrandBoxIcon, CheckIcon, EyeIcon, EyeOffIcon, ShieldCheckIcon } from '../components/Icons';
import { getDemoCredentials, isDemoModeActive, loginOwner, sendPasswordReset } from '../services/parcelService';

export default function LoginPage({ onLoginSuccess }) {
  const demoMode = isDemoModeActive();
  const demoCreds = getDemoCredentials();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [resetMode, setResetMode] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter both your registered email address and password.');
      return;
    }

    setLoading(true);
    try {
      const session = await loginOwner(email.trim(), password);
      onLoginSuccess(session);
    } catch (err) {
      setError(err.message || 'Unable to sign in. Please verify your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async (e) => {
    e.preventDefault();
    setError('');
    setResetSuccess('');
    if (!resetEmail.trim()) {
      setError('Please enter your registered email address.');
      return;
    }

    setLoading(true);
    try {
      await sendPasswordReset(resetEmail.trim());
      setResetSuccess(
        demoMode
          ? `Password recovery link simulated for ${resetEmail.trim()}. In production, Firebase sends a reset email.`
          : `Password reset email sent to ${resetEmail.trim()}. Please check your inbox.`
      );
    } catch (err) {
      setError(err.message || 'Unable to send password recovery email.');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = () => {
    setEmail(demoCreds.email);
    setPassword(demoCreds.password);
    setError('');
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-header">
          <div className="brand-mark" style={{ width: 52, height: 52, borderRadius: 14 }}>
            <BrandBoxIcon size={28} />
          </div>
          <h1>ParcelVault</h1>
          <p>Smart Parcel Delivery Box — Owner Control Portal</p>
        </div>

        {error && (
          <div className="alert-banner danger" role="alert">
            <AlertIcon size={18} />
            <div className="alert-body">{error}</div>
          </div>
        )}

        {resetSuccess && (
          <div className="alert-banner success" role="status">
            <CheckIcon size={18} />
            <div className="alert-body">{resetSuccess}</div>
          </div>
        )}

        {!resetMode ? (
          <form className="login-form" onSubmit={handleLogin} noValidate>
            <div className="form-group">
              <label className="form-label" htmlFor="login-email">
                Owner Email Address
              </label>
              <input
                id="login-email"
                type="email"
                className="form-input"
                placeholder="owner@example.com"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="login-password">
                Password
              </label>
              <div className="input-wrapper">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  className="form-input input-with-action"
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="input-action-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                </button>
              </div>
            </div>

            <div className="login-footer-row">
              <span style={{ color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <ShieldCheckIcon size={14} /> Protected by {demoMode ? 'Local Auth' : 'Firebase Auth'}
              </span>
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setResetMode(true);
                  setResetEmail(email);
                  setError('');
                  setResetSuccess('');
                }}
              >
                Forgot password?
              </button>
            </div>

            <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', padding: '11px 16px' }}>
              {loading ? 'Signing in...' : 'Sign In to Dashboard'}
            </button>
          </form>
        ) : (
          <form className="login-form" onSubmit={handlePasswordReset} noValidate>
            <div className="form-group">
              <label className="form-label" htmlFor="reset-email">
                Registered Email Address
              </label>
              <input
                id="reset-email"
                type="email"
                className="form-input"
                placeholder="owner@example.com"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', padding: '11px 16px' }}>
              {loading ? 'Sending...' : 'Send Password Recovery Email'}
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setResetMode(false);
                setError('');
                setResetSuccess('');
              }}
              style={{ width: '100%' }}
            >
              Back to Login
            </button>
          </form>
        )}

        {demoMode && (
          <div className="demo-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <strong>Demo Mode Active (ESP32 Simulator Ready)</strong>
              <button type="button" className="btn btn-secondary btn-sm" onClick={fillDemo}>
                Fill Demo
              </button>
            </div>
            <div>
              Email: <code className="mono">{demoCreds.email}</code>
              <br />
              Password: <code className="mono">{demoCreds.password}</code>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
