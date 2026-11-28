import React, { useEffect, useState } from 'react';
import { CloseIcon, KeypadIcon, LockIcon, UnlockIcon, WifiIcon, WifiOffIcon } from './Icons';
import { mockBackend } from '../services/mockFirebaseBackend';

const KEYPAD_BUTTONS = [
  '1', '2', '3', 'A',
  '4', '5', '6', 'B',
  '7', '8', '9', 'C',
  '*', '0', '#', 'D',
];

export default function Esp32SimulatorDrawer({ open, onClose, doorStatus, activeOtp }) {
  const [simState, setSimState] = useState(() => mockBackend.getSimState());
  const [entered, setEntered] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    const unsub = mockBackend.subscribeSimState(setSimState);
    return () => unsub();
  }, []);

  if (!open) return null;

  const handleKeyPress = (key) => {
    setFeedback('');
    if (key === '*') {
      setEntered('');
      return;
    }
    if (key === '#') {
      if (entered.length !== 6) {
        setFeedback('Enter a 6-digit OTP before pressing #.');
        return;
      }
      const res = mockBackend.submitKeypadOtp(entered);
      setFeedback(res.reason);
      setEntered('');
      return;
    }
    if (/^\d$/.test(key) && entered.length < 6) {
      setEntered((prev) => prev + key);
    }
  };

  const lockState = doorStatus?.lock_state || 'locked';

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside
        className="simulator-drawer"
        onClick={(e) => e.stopPropagation()}
        aria-label="ESP32 Hardware Test Bench"
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <KeypadIcon size={20} />
            <div>
              <h3 style={{ fontSize: 16, fontWeight: 700 }}>ESP32 Hardware Test Bench</h3>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Simulate Delivery Person & Hardware Edge Cases
              </span>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close simulator">
            <CloseIcon size={16} />
          </button>
        </div>

        {/* 16x2 I2C LCD Display */}
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 6 }}>
            16×2 I2C LCD DISPLAY
          </div>
          <div className={`lcd-screen ${simState.lcdError ? 'error' : ''}`}>
            <div>{simState.lcdLines[0]}</div>
            <div>{entered ? `OTP: ${entered.padEnd(6, '_')}` : simState.lcdLines[1]}</div>
          </div>
        </div>

        {/* Solenoid & Buzzer Status */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <span className={`badge ${lockState === 'unlocked' ? 'badge-warning' : 'badge-success'}`}>
            {lockState === 'unlocked' ? <UnlockIcon size={14} /> : <LockIcon size={14} />}
            Solenoid: {lockState === 'unlocked' ? 'OPEN' : 'LOCKED'}
          </span>
          <span className={`badge ${simState.buzzerActive ? 'badge-danger' : 'badge-neutral'}`}>
            Buzzer: {simState.buzzerActive ? 'ALERTING!' : 'Silent'}
          </span>
          {activeOtp && (
            <span className="badge badge-brand mono">Active OTP: {activeOtp}</span>
          )}
        </div>

        {/* 4x4 Matrix Keypad */}
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 6 }}>
            4×4 MATRIX KEYPAD (* = Clear, # = Submit)
          </div>
          <div className="keypad-grid">
            {KEYPAD_BUTTONS.map((key) => (
              <button
                key={key}
                type="button"
                className={`keypad-key ${key === '#' ? 'submit' : key === '*' ? 'clear' : ''}`}
                onClick={() => handleKeyPress(key)}
              >
                {key}
              </button>
            ))}
          </div>
          {feedback && (
            <div style={{ marginTop: 8, fontSize: 12.5, color: 'var(--text-secondary)' }}>{feedback}</div>
          )}
        </div>

        {/* Edge Case Simulation Controls */}
        <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>
            Hardware & Network Scenario Controls
          </div>

          <button
            type="button"
            className={`btn btn-sm ${simState.esp32Online ? 'btn-danger' : 'btn-primary'}`}
            onClick={() => mockBackend.toggleEsp32Online(!simState.esp32Online)}
          >
            {simState.esp32Online ? <WifiOffIcon size={15} /> : <WifiIcon size={15} />}
            {simState.esp32Online ? 'Simulate ESP32 Wi-Fi Disconnect' : 'Reconnect ESP32 Wi-Fi'}
          </button>

          <button
            type="button"
            className={`btn btn-sm ${simState.firebaseOnline ? 'btn-secondary' : 'btn-primary'}`}
            onClick={() => mockBackend.toggleFirebaseOnline(!simState.firebaseOnline)}
          >
            {simState.firebaseOnline ? 'Simulate Firebase Connection Failure' : 'Restore Firebase Connection'}
          </button>

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ flex: 1 }}
              onClick={() => mockBackend.forceExpireOtp()}
            >
              Expire Active OTP
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ flex: 1 }}
              onClick={() => mockBackend.lockDoorManually()}
              disabled={lockState === 'locked'}
            >
              Lock Door Now
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
