import React from 'react';
import { AlertIcon, CpuIcon, LockIcon, UnlockIcon, WifiIcon, WifiOffIcon } from '../components/Icons';
import { formatRelativeTime, formatTimestamp } from '../utils/formatters';

export default function DeviceStatusPage({
  isOnline,
  data,
  nowMs,
  demoMode,
  onOpenSimulator,
}) {
  const { deviceStatus, doorStatus } = data;
  const lockState = doorStatus?.lock_state || 'locked';
  const wifiConnected = deviceStatus?.wifi === 'connected' && isOnline;

  return (
    <>
      {!isOnline && (
        <div className="alert-banner danger" role="alert">
          <AlertIcon size={18} />
          <div className="alert-body">
            <strong>ESP32 Disconnected</strong>
            No heartbeat received within the last 45 seconds. Check the parcel box 12V power supply and Wi-Fi router coverage.
          </div>
        </div>
      )}

      <div className="card welcome-banner">
        <div>
          <h2 style={{ fontSize: 18 }}>Parcel Box Hardware & Connectivity</h2>
          <p>Real-time status reported by the ESP32 controller over Firebase Realtime Database.</p>
        </div>
        {demoMode && (
          <button type="button" className="btn btn-secondary" onClick={onOpenSimulator}>
            <CpuIcon size={16} />
            Open ESP32 Test Bench
          </button>
        )}
      </div>

      <div className="two-col-grid">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">ESP32 & Wi-Fi Telemetry</h3>
              <p className="card-subtitle">Heartbeat monitored automatically every 10 seconds</p>
            </div>
            <span className={`badge ${isOnline ? 'badge-success' : 'badge-danger'}`}>
              <span className={`status-dot ${isOnline ? 'pulse' : ''}`} />
              {isOnline ? 'Available' : 'Unavailable'}
            </span>
          </div>

          <div className="info-list">
            <div className="info-row">
              <span className="info-key">Device Connection Status</span>
              <span className="info-val" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                {isOnline ? <WifiIcon size={16} /> : <WifiOffIcon size={16} />}
                {isOnline ? 'Online' : 'Offline'}
              </span>
            </div>
            <div className="info-row">
              <span className="info-key">Wi-Fi Status</span>
              <span className="info-val">{wifiConnected ? 'Connected' : 'Disconnected'}</span>
            </div>
            <div className="info-row">
              <span className="info-key">Wi-Fi Network (SSID)</span>
              <span className="info-val mono">{deviceStatus?.wifi_ssid || 'Not reported'}</span>
            </div>
            <div className="info-row">
              <span className="info-key">Signal Strength (RSSI)</span>
              <span className="info-val tabular">
                {deviceStatus?.rssi !== undefined ? `${deviceStatus.rssi} dBm` : '—'}
              </span>
            </div>
            <div className="info-row">
              <span className="info-key">Last Heartbeat Timestamp</span>
              <span className="info-val tabular">
                {formatTimestamp(deviceStatus?.last_seen)} ({formatRelativeTime(deviceStatus?.last_seen, nowMs)})
              </span>
            </div>
            <div className="info-row">
              <span className="info-key">Firmware Build</span>
              <span className="info-val mono">{deviceStatus?.firmware_version || 'v1.4.2-esp32'}</span>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Solenoid Lock & Peripherals</h3>
              <p className="card-subtitle">Physical enclosure security state</p>
            </div>
            <span className={`badge ${lockState === 'unlocked' ? 'badge-warning' : 'badge-success'}`}>
              {lockState === 'unlocked' ? <UnlockIcon size={14} /> : <LockIcon size={14} />}
              {lockState === 'unlocked' ? 'Unlocked' : 'Locked'}
            </span>
          </div>

          <div className="info-list">
            <div className="info-row">
              <span className="info-key">Current Lock State</span>
              <span className="info-val">{lockState === 'unlocked' ? 'Unlocked (Door Open)' : 'Locked (Secured)'}</span>
            </div>
            <div className="info-row">
              <span className="info-key">Lock Status Updated</span>
              <span className="info-val tabular">{formatTimestamp(doorStatus?.updated_at)}</span>
            </div>
            <div className="info-row">
              <span className="info-key">Latest Successful Unlock</span>
              <span className="info-val tabular">{formatTimestamp(doorStatus?.last_unlocked_at)}</span>
            </div>
            <div className="info-row">
              <span className="info-key">Keypad & Display</span>
              <span className="info-val">4×4 Matrix Keypad + 16×2 I2C LCD</span>
            </div>
            <div className="info-row">
              <span className="info-key">Actuator & Alert</span>
              <span className="info-val">12V Solenoid Lock (MOSFET) + Buzzer</span>
            </div>
            <div className="info-row">
              <span className="info-key">Fail-Safe Behaviour</span>
              <span className="info-val">Remains locked during power loss</span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
