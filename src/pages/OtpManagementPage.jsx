import React, { useState } from 'react';
import { AlertIcon, CheckIcon, CopyIcon, KeyIcon, RefreshIcon } from '../components/Icons';
import { formatCountdown, formatTimestamp } from '../utils/formatters';

export default function OtpManagementPage({
  isOnline,
  data,
  otpState,
  onRequestOtp,
  requestingOtp,
  requestError,
}) {
  const [copied, setCopied] = useState(false);
  const { otpData, latestRequest } = data;
  const code = otpData?.code || '';
  const digits = code ? code.padEnd(6, '-').slice(0, 6).split('') : ['-', '-', '-', '-', '-', '-'];

  const handleCopy = async () => {
    if (!code || otpState.status !== 'active') return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback if clipboard API blocked
    }
  };

  const statusBadgeClass =
    otpState.status === 'active'
      ? 'badge-success'
      : otpState.status === 'pending'
        ? 'badge-warning'
        : otpState.status === 'locked_out'
          ? 'badge-danger'
          : 'badge-neutral';

  const requestTimedOut = latestRequest?.status === 'timeout';

  return (
    <>
      {!isOnline && (
        <div className="alert-banner warning" role="alert">
          <AlertIcon size={18} />
          <div className="alert-body">
            <strong>ESP32 Device Offline</strong>
            The parcel box microcontroller is currently offline. New OTP generation requests will remain pending or time out until ESP32 reconnects.
          </div>
        </div>
      )}

      {(requestError || requestTimedOut) && (
        <div className="alert-banner danger" role="alert">
          <AlertIcon size={18} />
          <div className="alert-body">
            <strong>OTP Request Did Not Complete</strong>
            {requestError ||
              'ESP32 did not respond in time. Verify the box is powered on and connected to Wi-Fi, then try again.'}
          </div>
        </div>
      )}

      <div className="card otp-hero-card">
        <div className="card-header" style={{ marginBottom: 0 }}>
          <div>
            <h2 className="card-title" style={{ fontSize: 18 }}>
              One-Time Password (OTP) Control
            </h2>
            <p className="card-subtitle">
              Requests are dispatched to Firebase; the 6-digit random OTP is generated and verified securely on ESP32.
            </p>
          </div>
          <span className={`badge ${statusBadgeClass}`}>{otpState.label}</span>
        </div>

        <div className="otp-digits-row" aria-live="polite">
          {digits.map((digit, index) => (
            <div
              key={index}
              className={`otp-digit-box ${
                otpState.status === 'expired' || otpState.status === 'used' || otpState.status === 'locked_out'
                  ? otpState.status === 'used'
                    ? 'used'
                    : 'expired'
                  : ''
              }`}
            >
              {otpState.status === 'pending' ? '•' : digit}
            </div>
          ))}
        </div>

        {otpState.status === 'active' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
              <span style={{ color: 'var(--text-muted)' }}>Validity Remaining (5-minute window)</span>
              <strong className="mono" style={{ color: otpState.remainingSeconds <= 45 ? 'var(--status-warning)' : 'var(--text-primary)' }}>
                {formatCountdown(otpState.remainingSeconds)}
              </strong>
            </div>
            <div className="otp-progress-track">
              <div
                className={`otp-progress-fill ${otpState.remainingSeconds <= 45 ? 'low' : ''}`}
                style={{ width: `${otpState.progressPct}%` }}
              />
            </div>
          </div>
        )}

        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onRequestOtp}
            disabled={requestingOtp || otpState.status === 'pending'}
          >
            {otpState.status === 'active' ? <RefreshIcon size={16} /> : <KeyIcon size={16} />}
            {requestingOtp || otpState.status === 'pending'
              ? 'Waiting for ESP32...'
              : otpState.status === 'active'
                ? 'Regenerate New OTP'
                : 'Generate OTP'}
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleCopy}
            disabled={otpState.status !== 'active' || !code}
          >
            {copied ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
            {copied ? 'OTP Copied!' : 'Copy OTP'}
          </button>
        </div>

        <div className="otp-meta-grid">
          <div className="meta-tile">
            <div className="meta-tile-label">Generated Timestamp</div>
            <div className="meta-tile-value tabular">
              {otpData?.generated_at ? formatTimestamp(otpData.generated_at) : '—'}
            </div>
          </div>
          <div className="meta-tile">
            <div className="meta-tile-label">Expires At</div>
            <div className="meta-tile-value tabular">
              {otpData?.expires_at ? formatTimestamp(otpData.expires_at) : '—'}
            </div>
          </div>
          <div className="meta-tile">
            <div className="meta-tile-label">Incorrect Keypad Attempts</div>
            <div className="meta-tile-value tabular">
              {otpData?.failed_attempts ?? 0} / 3 max
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <h3 className="card-title" style={{ marginBottom: 12 }}>
          OTP Security Policy & Delivery Workflow
        </h3>
        <div className="info-list">
          <div className="info-row">
            <span className="info-key">OTP Length & Validity</span>
            <span className="info-val">6 digits · 5 minutes</span>
          </div>
          <div className="info-row">
            <span className="info-key">Generation & Verification Authority</span>
            <span className="info-val">ESP32 Microcontroller (trusted hardware timer)</span>
          </div>
          <div className="info-row">
            <span className="info-key">Usage & Replay Protection</span>
            <span className="info-val">Single-use; invalidated immediately upon unlock or regeneration</span>
          </div>
          <div className="info-row">
            <span className="info-key">Brute-Force Protection</span>
            <span className="info-val">Temporary lockout after 3 consecutive incorrect attempts</span>
          </div>
        </div>
      </div>
    </>
  );
}
