import React from 'react';
import {
  AlertIcon,
  CpuIcon,
  HistoryIcon,
  KeyIcon,
  LockIcon,
  UnlockIcon,
  WifiIcon,
  WifiOffIcon,
} from '../components/Icons';
import { formatCountdown, formatEventTitle, formatRelativeTime, formatTimestamp } from '../utils/formatters';

export default function DashboardPage({
  session,
  isOnline,
  browserOnline,
  firebaseError,
  data,
  otpState,
  nowMs,
  onNavigate,
  onRequestOtp,
  requestingOtp,
}) {
  const { deviceStatus, doorStatus, otpData, history } = data;
  const lockState = doorStatus?.lock_state || 'locked';
  const latestActivity = history[0] || null;

  const otpBadgeClass =
    otpState.status === 'active'
      ? 'badge-success'
      : otpState.status === 'pending'
        ? 'badge-warning'
        : otpState.status === 'locked_out'
          ? 'badge-danger'
          : 'badge-neutral';

  return (
    <>
      {!browserOnline && (
        <div className="alert-banner danger" role="alert">
          <WifiOffIcon size={18} />
          <div className="alert-body">
            <strong>Internet Connection Lost</strong>
            Showing last known telemetry. Live updates will resume once your connection is restored.
          </div>
        </div>
      )}

      {firebaseError && (
        <div className="alert-banner danger" role="alert">
          <AlertIcon size={18} />
          <div className="alert-body">
            <strong>Firebase Connection Issue</strong>
            {firebaseError}
          </div>
        </div>
      )}

      {!isOnline && (
        <div className="alert-banner warning" role="alert">
          <AlertIcon size={18} />
          <div className="alert-body">
            <strong>ESP32 Parcel Box is Offline</strong>
            Last heartbeat was {formatRelativeTime(deviceStatus?.last_seen, nowMs)}. OTP generation requests require an online ESP32 device.
          </div>
        </div>
      )}

      <div className="card welcome-banner">
        <div>
          <h2>Welcome back, {session?.email}</h2>
          <p>Monitor your smart parcel box in real time and issue one-time keypad codes remotely.</p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={() => onNavigate('otp')}>
            <KeyIcon size={16} />
            Open OTP Manager
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onRequestOtp}
            disabled={requestingOtp || otpState.status === 'pending'}
          >
            <KeyIcon size={16} />
            {requestingOtp || otpState.status === 'pending' ? 'Requesting OTP...' : 'Generate OTP'}
          </button>
        </div>
      </div>

      <div className="stats-grid">
        <div className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">ESP32 Connectivity</span>
            <div className={`stat-icon-box ${isOnline ? 'success' : 'danger'}`}>
              {isOnline ? <WifiIcon size={18} /> : <WifiOffIcon size={18} />}
            </div>
          </div>
          <div className="stat-value">
            <span className={`badge ${isOnline ? 'badge-success' : 'badge-danger'}`} style={{ fontSize: 14 }}>
              <span className={`status-dot ${isOnline ? 'pulse' : ''}`} />
              {isOnline ? 'Online' : 'Offline'}
            </span>
          </div>
          <div className="stat-meta">
            Last seen: {formatRelativeTime(deviceStatus?.last_seen, nowMs)}
          </div>
        </div>

        <div className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Door Lock Status</span>
            <div className={`stat-icon-box ${lockState === 'unlocked' ? 'warning' : 'brand'}`}>
              {lockState === 'unlocked' ? <UnlockIcon size={18} /> : <LockIcon size={18} />}
            </div>
          </div>
          <div className="stat-value">
            {lockState === 'unlocked' ? 'Unlocked' : 'Locked'}
          </div>
          <div className="stat-meta">
            Updated: {formatRelativeTime(doorStatus?.updated_at, nowMs)}
          </div>
        </div>

        <div className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Current OTP Status</span>
            <div className={`stat-icon-box ${otpState.status === 'active' ? 'success' : 'brand'}`}>
              <KeyIcon size={18} />
            </div>
          </div>
          <div className="stat-value" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className={`badge ${otpBadgeClass}`} style={{ fontSize: 13 }}>
              {otpState.label}
            </span>
            {otpState.status === 'active' && (
              <span className="mono" style={{ fontSize: 18 }}>
                {formatCountdown(otpState.remainingSeconds)}
              </span>
            )}
          </div>
          <div className="stat-meta">
            {otpState.status === 'active' && otpData?.code
              ? `Code: ${otpData.code}`
              : 'Request a 6-digit OTP when a courier arrives'}
          </div>
        </div>

        <div className="card stat-card">
          <div className="stat-top">
            <span className="stat-label">Latest Access Activity</span>
            <div className="stat-icon-box">
              <HistoryIcon size={18} />
            </div>
          </div>
          <div className="stat-value" style={{ fontSize: 17 }}>
            {latestActivity ? formatEventTitle(latestActivity.event) : 'No activity yet'}
          </div>
          <div className="stat-meta">
            {latestActivity ? formatRelativeTime(latestActivity.timestamp, nowMs) : 'Waiting for first delivery'}
          </div>
        </div>
      </div>

      <div className="two-col-grid">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Recent Delivery Activity</h3>
              <p className="card-subtitle">Live audit trail synced from ESP32 via Firebase</p>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate('history')}>
              View All
            </button>
          </div>

          {history.length === 0 ? (
            <div className="empty-state" style={{ padding: '24px 12px' }}>
              <HistoryIcon size={24} />
              <span>No delivery or keypad events recorded yet.</span>
            </div>
          ) : (
            <div className="info-list">
              {history.slice(0, 4).map((item) => (
                <div key={item.id} className="info-row">
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>{formatEventTitle(item.event)}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                      {item.details || formatTimestamp(item.timestamp)}
                    </div>
                  </div>
                  <span
                    className={`badge ${
                      item.result === 'success'
                        ? 'badge-success'
                        : item.result === 'failed'
                          ? 'badge-danger'
                          : 'badge-neutral'
                    }`}
                  >
                    {item.result}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Hardware & Telemetry Summary</h3>
              <p className="card-subtitle">ESP32 parcel locker live communication metrics</p>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate('device')}>
              <CpuIcon size={14} /> Details
            </button>
          </div>

          <div className="info-list">
            <div className="info-row">
              <span className="info-key">Wi-Fi Status</span>
              <span className="info-val">
                {deviceStatus?.wifi === 'connected' ? `Connected (${deviceStatus?.wifi_ssid || 'Wi-Fi'})` : 'Disconnected'}
              </span>
            </div>
            <div className="info-row">
              <span className="info-key">Last Device Communication</span>
              <span className="info-val tabular">{formatTimestamp(deviceStatus?.last_seen)}</span>
            </div>
            <div className="info-row">
              <span className="info-key">Last Door Unlock</span>
              <span className="info-val tabular">{formatTimestamp(doorStatus?.last_unlocked_at)}</span>
            </div>
            <div className="info-row">
              <span className="info-key">Solenoid Lock Mechanism</span>
              <span className="info-val">{lockState === 'unlocked' ? 'Open (Energized)' : 'Secured (Locked)'}</span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
