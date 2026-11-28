/**
 * Domain service abstracting Firebase Realtime Database / Auth and Demo ESP32 Simulator.
 * Separates backend communication from React UI components (PRD Section 13.6).
 */

import {
  firebaseChangePassword,
  firebaseRefreshSession,
  firebaseSendPasswordReset,
  firebaseSignIn,
  isFirebaseConfigured,
  rtdbRequest,
  subscribeRtdbRoot,
} from './firebaseClient';
import { DEMO_CREDENTIALS, mockBackend } from './mockFirebaseBackend';

const SESSION_KEY = 'parcelvault_auth_session_v1';

export function getAuthSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.email) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveAuthSession(session) {
  try {
    if (!session) {
      localStorage.removeItem(SESSION_KEY);
    } else {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore storage errors
  }
}

export function isDemoModeActive() {
  return !isFirebaseConfigured();
}

export function getDemoCredentials() {
  return DEMO_CREDENTIALS;
}

export async function loginOwner(email, password) {
  if (isDemoModeActive()) {
    const session = mockBackend.signIn(email, password);
    saveAuthSession({ ...session, mode: 'demo' });
    return { ...session, mode: 'demo' };
  }
  const session = await firebaseSignIn(email, password);
  const full = { ...session, mode: 'firebase' };
  saveAuthSession(full);
  return full;
}

export async function logoutOwner() {
  mockBackend.stop();
  saveAuthSession(null);
}

export async function sendPasswordReset(email) {
  if (isDemoModeActive()) {
    return mockBackend.sendPasswordReset(email);
  }
  return firebaseSendPasswordReset(email);
}

export async function updateOwnerPassword(session, currentPassword, newPassword) {
  if (isDemoModeActive()) {
    return mockBackend.changePassword(session.uid, currentPassword, newPassword);
  }
  let token = session.idToken;
  if (session.expiresAt && Date.now() > session.expiresAt - 60_000 && session.refreshToken) {
    const refreshed = await firebaseRefreshSession(session.refreshToken);
    token = refreshed.idToken;
  }
  const updated = await firebaseChangePassword(token, newPassword);
  const nextSession = { ...session, ...updated };
  saveAuthSession(nextSession);
  return nextSession;
}

export function subscribeParcelBoxData(session, onData, onError) {
  if (isDemoModeActive()) {
    mockBackend.start();
    const unsub = mockBackend.subscribe((raw) => {
      onData(normalizeDatabaseSnapshot(raw));
    });
    return () => {
      unsub();
    };
  }

  let unsub = () => {};
  let active = true;

  const startStream = async () => {
    try {
      let token = session.idToken;
      if (session.expiresAt && Date.now() > session.expiresAt - 60_000 && session.refreshToken) {
        const refreshed = await firebaseRefreshSession(session.refreshToken);
        token = refreshed.idToken;
        saveAuthSession({ ...session, ...refreshed });
      }
      if (!active) return;
      unsub = subscribeRtdbRoot(
        token,
        (raw) => onData(normalizeDatabaseSnapshot(raw)),
        (err) => onError(err)
      );
    } catch (err) {
      onError(err);
    }
  };

  startStream();
  return () => {
    active = false;
    unsub();
  };
}

export async function requestNewOtp(session) {
  if (isDemoModeActive()) {
    return mockBackend.requestOtp();
  }
  const requestId = `req_${Date.now()}`;
  await rtdbRequest(`otp_requests/${requestId}`, session.idToken, 'PUT', {
    status: 'pending',
    requested_at: Math.floor(Date.now() / 1000),
  });
  return requestId;
}

function normalizeDatabaseSnapshot(raw) {
  const safe = raw && typeof raw === 'object' ? raw : {};
  const otpRequestsObj = safe.otp_requests && typeof safe.otp_requests === 'object' ? safe.otp_requests : {};
  const requestEntries = Object.entries(otpRequestsObj)
    .map(([id, val]) => ({ id, ...(val || {}) }))
    .sort((a, b) => (b.requested_at || 0) - (a.requested_at || 0));

  const latestRequest = requestEntries[0] || null;

  const historyObj =
    safe.delivery_history && typeof safe.delivery_history === 'object' ? safe.delivery_history : {};
  const historyList = Object.entries(historyObj)
    .map(([id, val]) => ({
      id,
      event: val?.event || 'unknown',
      result: val?.result || 'info',
      timestamp: val?.timestamp || 0,
      details: val?.details || '',
      door_state: val?.door_state || 'locked',
    }))
    .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

  return {
    otpData: safe.otp_data && typeof safe.otp_data === 'object' ? safe.otp_data : null,
    latestRequest,
    deviceStatus: safe.device_status && typeof safe.device_status === 'object' ? safe.device_status : null,
    doorStatus: safe.door_status && typeof safe.door_status === 'object' ? safe.door_status : null,
    history: historyList,
  };
}
