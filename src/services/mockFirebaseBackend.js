/**
 * Local Firebase + ESP32 Hardware Simulator Backend (Demo Mode).
 * Mirrors the exact Firebase Realtime Database schema (Section 10.3) and ESP32 verification rules.
 */

import { MAX_FAILED_OTP_ATTEMPTS, OTP_VALIDITY_SECONDS, toMillis } from '../utils/formatters.js';

const DEMO_DB_KEY = 'parcelvault_demo_db_v1';
const DEMO_USERS_KEY = 'parcelvault_demo_users_v1';

export const DEMO_CREDENTIALS = {
  email: 'owner@parcelbox.local',
  password: 'ParcelBox@2026',
};

function nowUnixSeconds() {
  return Math.floor(Date.now() / 1000);
}

function createInitialDb() {
  const now = nowUnixSeconds();
  return {
    users: {
      owner_demo_01: {
        email: DEMO_CREDENTIALS.email,
        name: 'Homeowner',
        box_id: 'ESP32-BOX-01',
      },
    },
    otp_requests: {},
    otp_data: {
      code: '',
      status: 'none',
      generated_at: 0,
      expires_at: 0,
      failed_attempts: 0,
    },
    device_status: {
      connection: 'online',
      wifi: 'connected',
      wifi_ssid: 'HomeNet-IoT-2.4G',
      rssi: -54,
      last_seen: now,
      firmware_version: 'v1.4.2-esp32',
    },
    door_status: {
      lock_state: 'locked',
      updated_at: now - 1800,
      last_unlocked_at: now - 3600,
    },
    delivery_history: {
      evt_seed_01: {
        event: 'otp_verified',
        result: 'success',
        timestamp: now - 3600,
        details: 'Valid 6-digit OTP entered on box keypad.',
        door_state: 'unlocked',
      },
      evt_seed_02: {
        event: 'door_locked',
        result: 'success',
        timestamp: now - 3590,
        details: 'Solenoid lock engaged automatically after parcel drop.',
        door_state: 'locked',
      },
      evt_seed_03: {
        event: 'otp_failed',
        result: 'failed',
        timestamp: now - 7200,
        details: 'Incorrect OTP attempt #1 from physical keypad.',
        door_state: 'locked',
      },
    },
  };
}

function loadUsers() {
  try {
    const raw = localStorage.getItem(DEMO_USERS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage errors
  }
  const initial = [{ uid: 'owner_demo_01', email: DEMO_CREDENTIALS.email, password: DEMO_CREDENTIALS.password }];
  try {
    localStorage.setItem(DEMO_USERS_KEY, JSON.stringify(initial));
  } catch {
    // ignore
  }
  return initial;
}

function saveUsers(users) {
  try {
    localStorage.setItem(DEMO_USERS_KEY, JSON.stringify(users));
  } catch {
    // ignore
  }
}

function loadDb() {
  try {
    const raw = localStorage.getItem(DEMO_DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed;
      }
    }
  } catch {
    // fallback
  }
  const initial = createInitialDb();
  saveDb(initial);
  return initial;
}

function saveDb(db) {
  try {
    localStorage.setItem(DEMO_DB_KEY, JSON.stringify(db));
  } catch {
    // ignore
  }
}

class MockFirebaseBackend {
  constructor() {
    this.db = loadDb();
    this.listeners = new Set();
    this.simListeners = new Set();
    this.esp32Online = this.db.device_status?.connection === 'online';
    this.firebaseOnline = true;
    this.lcdLines = ['PARCEL VAULT', 'ENTER OTP + #'];
    this.lcdError = false;
    this.buzzerActive = false;
    this.lockoutUntilMs = 0;
    this.heartbeatTimer = null;
    this.relockTimer = null;
    this.buzzerTimer = null;
  }

  start() {
    if (this.heartbeatTimer) return;
    if (this.esp32Online) {
      this.sendHeartbeat();
    }
    this.heartbeatTimer = setInterval(() => {
      if (this.esp32Online && this.firebaseOnline) {
        this.sendHeartbeat();
      }
    }, 10_000);
  }

  stop() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.relockTimer) {
      clearTimeout(this.relockTimer);
      this.relockTimer = null;
    }
    if (this.buzzerTimer) {
      clearTimeout(this.buzzerTimer);
      this.buzzerTimer = null;
    }
  }

  subscribe(callback) {
    this.listeners.add(callback);
    callback(this.getSnapshot());
    return () => this.listeners.delete(callback);
  }

  subscribeSimState(callback) {
    this.simListeners.add(callback);
    callback(this.getSimState());
    return () => this.simListeners.delete(callback);
  }

  getSnapshot() {
    return JSON.parse(JSON.stringify(this.db));
  }

  getSimState() {
    return {
      esp32Online: this.esp32Online,
      firebaseOnline: this.firebaseOnline,
      lcdLines: [...this.lcdLines],
      lcdError: this.lcdError,
      buzzerActive: this.buzzerActive,
      lockoutUntilMs: this.lockoutUntilMs,
    };
  }

  emit() {
    saveDb(this.db);
    if (!this.firebaseOnline) return;
    const snap = this.getSnapshot();
    this.listeners.forEach((cb) => cb(snap));
  }

  emitSim() {
    const state = this.getSimState();
    this.simListeners.forEach((cb) => cb(state));
  }

  setLcd(line1, line2, isError = false) {
    this.lcdLines = [line1, line2];
    this.lcdError = isError;
    this.emitSim();
  }

  triggerBuzzer() {
    this.buzzerActive = true;
    this.emitSim();
    if (this.buzzerTimer) clearTimeout(this.buzzerTimer);
    this.buzzerTimer = setTimeout(() => {
      this.buzzerActive = false;
      this.emitSim();
    }, 2200);
  }

  // Auth methods
  signIn(email, password) {
    const users = loadUsers();
    const normalized = String(email || '').trim().toLowerCase();
    const found = users.find((u) => u.email.toLowerCase() === normalized && u.password === password);
    if (!found) {
      throw new Error('Invalid email or password. Please check your credentials and try again.');
    }
    return {
      uid: found.uid,
      email: found.email,
      idToken: 'demo-session-token',
      refreshToken: 'demo-refresh-token',
      expiresAt: Date.now() + 86_400_000,
    };
  }

  sendPasswordReset(email) {
    const users = loadUsers();
    const normalized = String(email || '').trim().toLowerCase();
    const found = users.find((u) => u.email.toLowerCase() === normalized);
    if (!found) {
      throw new Error('No owner account found for that email address.');
    }
    return true;
  }

  changePassword(uid, currentPassword, newPassword) {
    if (!newPassword || newPassword.length < 6) {
      throw new Error('New password must be at least 6 characters long.');
    }
    const users = loadUsers();
    const idx = users.findIndex((u) => u.uid === uid);
    if (idx === -1) throw new Error('Account not found.');
    if (users[idx].password !== currentPassword) {
      throw new Error('Current password is incorrect.');
    }
    users[idx] = { ...users[idx], password: newPassword };
    saveUsers(users);
    return true;
  }

  // Database & ESP32 operations
  appendHistory(event, result, details, doorState = this.db.door_status.lock_state) {
    const id = `evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    this.db.delivery_history[id] = {
      event,
      result,
      timestamp: nowUnixSeconds(),
      details,
      door_state: doorState,
    };
  }

  sendHeartbeat() {
    if (!this.firebaseOnline) return;
    this.db.device_status = {
      ...this.db.device_status,
      connection: 'online',
      wifi: 'connected',
      last_seen: nowUnixSeconds(),
    };
    this.emit();
  }

  toggleEsp32Online(online) {
    this.esp32Online = online;
    this.db.device_status = {
      ...this.db.device_status,
      connection: online ? 'online' : 'offline',
      wifi: online ? 'connected' : 'disconnected',
      last_seen: online ? nowUnixSeconds() : this.db.device_status.last_seen,
    };
    if (online) {
      this.setLcd('PARCEL VAULT', 'WIFI RECONNECTED', false);
      setTimeout(() => {
        if (this.esp32Online) this.setLcd('PARCEL VAULT', 'ENTER OTP + #', false);
      }, 2000);
    } else {
      this.setLcd('OFFLINE MODE', 'NO WI-FI SIGNAL', true);
    }
    this.emit();
    this.emitSim();
  }

  toggleFirebaseOnline(online) {
    this.firebaseOnline = online;
    this.emitSim();
    if (online) {
      this.emit();
    }
  }

  async requestOtp() {
    if (!this.firebaseOnline) {
      throw new Error('Cannot reach Firebase Realtime Database. Check your internet connection.');
    }
    const requestId = `req_${Date.now()}`;
    const requestedAt = nowUnixSeconds();

    // Cancel any old pending requests (EH-10)
    Object.keys(this.db.otp_requests).forEach((key) => {
      if (this.db.otp_requests[key].status === 'pending') {
        this.db.otp_requests[key].status = 'cancelled';
      }
    });

    this.db.otp_requests[requestId] = {
      status: 'pending',
      requested_at: requestedAt,
    };
    this.emit();

    // Simulate ESP32 polling & generating OTP
    setTimeout(() => {
      if (!this.esp32Online || !this.firebaseOnline) {
        // ESP32 is offline -> request times out after 5s (Case 1 / EH-05)
        setTimeout(() => {
          if (this.db.otp_requests[requestId]?.status === 'pending') {
            this.db.otp_requests[requestId].status = 'timeout';
            this.emit();
          }
        }, 4500);
        return;
      }

      // Generate random 6-digit OTP on ESP32 (FR-13)
      const code = String(Math.floor(100000 + Math.random() * 900000));
      const genAt = nowUnixSeconds();
      this.lockoutUntilMs = 0;
      this.db.otp_requests[requestId].status = 'fulfilled';
      this.db.otp_data = {
        code,
        status: 'active',
        generated_at: genAt,
        expires_at: genAt + OTP_VALIDITY_SECONDS,
        failed_attempts: 0,
      };
      this.appendHistory(
        'otp_generated',
        'info',
        'ESP32 generated a new 6-digit one-time password.',
        this.db.door_status.lock_state
      );
      this.setLcd('NEW OTP READY', 'ENTER OTP + #', false);
      this.emit();
      this.emitSim();
    }, 650);

    return requestId;
  }

  forceExpireOtp() {
    if (!this.db.otp_data?.code) return;
    this.db.otp_data = {
      ...this.db.otp_data,
      status: 'expired',
      expires_at: nowUnixSeconds() - 5,
    };
    this.appendHistory('otp_expired', 'info', 'OTP expired after 5-minute validity window.');
    this.emit();
  }

  lockDoorManually() {
    if (this.relockTimer) clearTimeout(this.relockTimer);
    this.db.door_status = {
      ...this.db.door_status,
      lock_state: 'locked',
      updated_at: nowUnixSeconds(),
    };
    this.appendHistory('door_locked', 'success', 'Parcel box solenoid door locked.', 'locked');
    this.setLcd('PARCEL VAULT', 'DOOR LOCKED', false);
    this.emit();
  }

  // Delivery Person Keypad Verification on ESP32 (Section 8.2 / 9.3 / 11.2)
  submitKeypadOtp(enteredCode) {
    const nowMs = Date.now();
    const nowSec = nowUnixSeconds();
    const otp = this.db.otp_data;

    if (this.lockoutUntilMs > nowMs) {
      const waitSec = Math.ceil((this.lockoutUntilMs - nowMs) / 1000);
      this.triggerBuzzer();
      this.setLcd('ACCESS BLOCKED', `WAIT ${waitSec}s`, true);
      return { ok: false, reason: `Keypad temporarily blocked for ${waitSec}s after 3 failed attempts.` };
    }

    if (!otp || !otp.code || otp.status === 'none') {
      this.triggerBuzzer();
      this.setLcd('ACCESS DENIED', 'NO ACTIVE OTP', true);
      if (this.firebaseOnline) {
        this.appendHistory('otp_failed', 'failed', 'Keypad entry attempted with no active OTP.');
        this.emit();
      }
      return { ok: false, reason: 'No active OTP generated.' };
    }

    if (otp.status === 'used') {
      this.triggerBuzzer();
      this.setLcd('ACCESS DENIED', 'OTP ALREADY USED', true);
      if (this.firebaseOnline) {
        this.appendHistory('otp_failed', 'failed', 'Rejected reuse of an already-used OTP.');
        this.emit();
      }
      return { ok: false, reason: 'OTP has already been used.' };
    }

    if (otp.status === 'expired' || nowSec > toMillis(otp.expires_at) / 1000) {
      this.db.otp_data = { ...otp, status: 'expired' };
      this.triggerBuzzer();
      this.setLcd('ACCESS DENIED', 'OTP EXPIRED', true);
      if (this.firebaseOnline) {
        this.appendHistory('otp_failed', 'failed', 'Entered OTP rejected because it expired.');
        this.emit();
      }
      return { ok: false, reason: 'OTP has expired.' };
    }

    if (enteredCode === otp.code) {
      // Valid OTP -> grant access!
      this.db.otp_data = {
        ...otp,
        status: 'used',
        failed_attempts: 0,
      };
      this.db.door_status = {
        lock_state: 'unlocked',
        updated_at: nowSec,
        last_unlocked_at: nowSec,
      };
      this.setLcd('ACCESS GRANTED', 'DOOR OPEN', false);
      if (this.firebaseOnline) {
        this.appendHistory(
          'otp_verified',
          'success',
          'OTP verified on ESP32 keypad. Solenoid unlocked.',
          'unlocked'
        );
        this.emit();
      }

      if (this.relockTimer) clearTimeout(this.relockTimer);
      this.relockTimer = setTimeout(() => {
        this.lockDoorManually();
      }, 8000);

      return { ok: true, reason: 'DOOR OPEN — Solenoid unlocked for 8 seconds.' };
    }

    // Incorrect OTP
    const nextAttempts = (otp.failed_attempts || 0) + 1;
    const isLockout = nextAttempts >= MAX_FAILED_OTP_ATTEMPTS;
    this.db.otp_data = {
      ...otp,
      failed_attempts: nextAttempts,
      status: isLockout ? 'locked_out' : otp.status,
    };
    this.triggerBuzzer();

    if (isLockout) {
      this.lockoutUntilMs = nowMs + 30_000;
      this.setLcd('ACCESS DENIED', 'LOCKED OUT 30s', true);
      if (this.firebaseOnline) {
        this.appendHistory(
          'otp_lockout',
          'failed',
          '3 consecutive incorrect OTP attempts. Keypad temporarily blocked.'
        );
        this.emit();
      }
      this.emitSim();
      return { ok: false, reason: '3 consecutive incorrect attempts. Access blocked for 30s.' };
    }

    this.setLcd('ACCESS DENIED', `TRY ${nextAttempts}/${MAX_FAILED_OTP_ATTEMPTS}`, true);
    if (this.firebaseOnline) {
      this.appendHistory(
        'otp_failed',
        'failed',
        `Incorrect OTP entered on keypad (attempt ${nextAttempts} of ${MAX_FAILED_OTP_ATTEMPTS}).`
      );
      this.emit();
    }
    return {
      ok: false,
      reason: `Incorrect OTP (attempt ${nextAttempts}/${MAX_FAILED_OTP_ATTEMPTS}).`,
    };
  }
}

export const mockBackend = new MockFirebaseBackend();
