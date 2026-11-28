import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './App.css';
import Esp32SimulatorDrawer from './components/Esp32SimulatorDrawer';
import { KeypadIcon, MenuIcon } from './components/Icons';
import { NotificationBell, ToastStack } from './components/NotificationCenter';
import Sidebar from './components/Sidebar';
import DashboardPage from './pages/DashboardPage';
import DeliveryHistoryPage from './pages/DeliveryHistoryPage';
import DeviceStatusPage from './pages/DeviceStatusPage';
import LoginPage from './pages/LoginPage';
import OtpManagementPage from './pages/OtpManagementPage';
import SettingsPage from './pages/SettingsPage';
import {
  getAuthSession,
  isDemoModeActive,
  logoutOwner,
  requestNewOtp,
  saveAuthSession,
  subscribeParcelBoxData,
} from './services/parcelService';
import { computeDeviceOnline, computeOtpViewState } from './utils/formatters';

const THEME_STORAGE_KEY = 'parcelvault_theme';

const PAGE_TITLES = {
  dashboard: 'Main Dashboard',
  otp: 'OTP Management',
  history: 'Delivery History',
  device: 'Device Status',
  settings: 'Settings',
};

function resolveTheme(preference) {
  if (preference === 'system') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return preference === 'dark' ? 'dark' : 'light';
}

export default function App() {
  const [session, setSession] = useState(() => getAuthSession());
  const [activePage, setActivePage] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [simulatorOpen, setSimulatorOpen] = useState(false);

  const [themePreference, setThemePreference] = useState(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) || 'system';
    } catch {
      return 'system';
    }
  });

  const [data, setData] = useState({
    otpData: null,
    latestRequest: null,
    deviceStatus: null,
    doorStatus: null,
    history: [],
  });
  const [firebaseError, setFirebaseError] = useState('');
  const [browserOnline, setBrowserOnline] = useState(() => navigator.onLine);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [requestingOtp, setRequestingOtp] = useState(false);
  const [requestError, setRequestError] = useState('');

  const [notifications, setNotifications] = useState([]);
  const [toasts, setToasts] = useState([]);

  const prevSnapshotRef = useRef({
    initialized: false,
    isOnline: null,
    otpStatus: null,
    latestHistoryId: null,
  });

  const demoMode = isDemoModeActive();

  const pushNotification = useCallback((title, message, tone = 'info') => {
    const id = `n_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const item = { id, title, message, tone, read: false, createdAt: Date.now() };
    setNotifications((prev) => [item, ...prev].slice(0, 25));
    setToasts((prev) => [...prev, item].slice(-3));
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  // Theme application & persistence (FR-32, FR-33, FR-34)
  useEffect(() => {
    const apply = () => {
      document.documentElement.setAttribute('data-theme', resolveTheme(themePreference));
    };
    apply();
    try {
      localStorage.setItem(THEME_STORAGE_KEY, themePreference);
    } catch {
      // ignore
    }

    if (themePreference !== 'system') return undefined;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [themePreference]);

  // Browser internet connectivity tracking (EH-02)
  useEffect(() => {
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // 1-second clock tick for live OTP countdown and heartbeat staleness
  useEffect(() => {
    if (!session) return undefined;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [session]);

  const isOnline = useMemo(() => computeDeviceOnline(data.deviceStatus, nowMs), [data.deviceStatus, nowMs]);
  const otpState = useMemo(
    () => computeOtpViewState(data.otpData, data.latestRequest, nowMs),
    [data.otpData, data.latestRequest, nowMs]
  );

  // Subscribe to Firebase Realtime Database or Demo Simulator and emit notifications on transitions
  useEffect(() => {
    if (!session) return undefined;
    prevSnapshotRef.current = {
      initialized: false,
      isOnline: null,
      otpStatus: null,
      latestHistoryId: null,
    };

    const unsub = subscribeParcelBoxData(
      session,
      (nextData) => {
        setFirebaseError('');
        setData(nextData);

        const now = Date.now();
        const nextOnline = computeDeviceOnline(nextData.deviceStatus, now);
        const nextOtpState = computeOtpViewState(nextData.otpData, nextData.latestRequest, now);
        const latestEvt = nextData.history[0] || null;
        const prev = prevSnapshotRef.current;

        if (!prev.initialized) {
          prevSnapshotRef.current = {
            initialized: true,
            isOnline: nextOnline,
            otpStatus: nextOtpState.status,
            latestHistoryId: latestEvt?.id || null,
          };
          return;
        }

        if (prev.isOnline !== null && prev.isOnline !== nextOnline) {
          if (nextOnline) {
            pushNotification('ESP32 Reconnected', 'Parcel box hardware is back online.', 'success');
          } else {
            pushNotification('ESP32 Disconnected', 'Parcel box heartbeat lost. Device appears offline.', 'warning');
          }
        }

        if (prev.otpStatus === 'active' && nextOtpState.status === 'expired') {
          pushNotification('OTP Expired', 'The 5-minute OTP validity window has ended.', 'warning');
        }

        if (latestEvt && latestEvt.id !== prev.latestHistoryId) {
          if (latestEvt.event === 'otp_verified') {
            pushNotification('OTP Verified', 'Delivery person unlocked the parcel box.', 'success');
          } else if (latestEvt.event === 'otp_failed' || latestEvt.event === 'otp_lockout') {
            pushNotification('Failed OTP Attempt', latestEvt.details || 'Invalid OTP entered on keypad.', 'danger');
          } else if (latestEvt.event === 'door_locked') {
            pushNotification('Door Locked', 'Parcel box solenoid lock engaged.', 'info');
          }
        }

        prevSnapshotRef.current = {
          initialized: true,
          isOnline: nextOnline,
          otpStatus: nextOtpState.status,
          latestHistoryId: latestEvt?.id || null,
        };
      },
      (err) => {
        setFirebaseError(err?.message || 'Unable to connect to Firebase Realtime Database.');
      }
    );

    return () => {
      unsub();
    };
  }, [session, pushNotification]);

  const handleRequestOtp = async () => {
    setRequestError('');
    setRequestingOtp(true);
    try {
      await requestNewOtp(session);
      if (activePage !== 'otp') {
        pushNotification('OTP Requested', 'Waiting for ESP32 to generate a 6-digit code.', 'info');
      }
    } catch (err) {
      const msg = err?.message || 'Failed to send OTP request.';
      setRequestError(msg);
      pushNotification('OTP Request Failed', msg, 'danger');
    } finally {
      setRequestingOtp(false);
    }
  };

  const handleLogout = async () => {
    await logoutOwner();
    setSession(null);
    setActivePage('dashboard');
    setNotifications([]);
    setToasts([]);
  };

  if (!session) {
    return <LoginPage onLoginSuccess={(newSession) => setSession(newSession)} />;
  }

  return (
    <div className="app-shell">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        onLogout={handleLogout}
        isOnline={isOnline}
        lockState={data.doorStatus?.lock_state || 'locked'}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="main-column">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
            >
              <MenuIcon size={18} />
            </button>
            <h1 className="page-title">{PAGE_TITLES[activePage]}</h1>
          </div>

          <div className="topbar-actions">
            {demoMode && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSimulatorOpen(true)}
              >
                <KeypadIcon size={15} />
                <span>ESP32 Simulator</span>
              </button>
            )}

            <NotificationBell
              notifications={notifications}
              onMarkAllRead={() =>
                setNotifications((prev) => prev.map((item) => ({ ...item, read: true })))
              }
              onClearAll={() => setNotifications([])}
            />
          </div>
        </header>

        <main className="content-area">
          {activePage === 'dashboard' && (
            <DashboardPage
              session={session}
              isOnline={isOnline}
              browserOnline={browserOnline}
              firebaseError={firebaseError}
              data={data}
              otpState={otpState}
              nowMs={nowMs}
              onNavigate={setActivePage}
              onRequestOtp={handleRequestOtp}
              requestingOtp={requestingOtp}
            />
          )}

          {activePage === 'otp' && (
            <OtpManagementPage
              isOnline={isOnline}
              data={data}
              otpState={otpState}
              onRequestOtp={handleRequestOtp}
              requestingOtp={requestingOtp}
              requestError={requestError}
            />
          )}

          {activePage === 'history' && <DeliveryHistoryPage history={data.history} />}

          {activePage === 'device' && (
            <DeviceStatusPage
              isOnline={isOnline}
              data={data}
              nowMs={nowMs}
              demoMode={demoMode}
              onOpenSimulator={() => setSimulatorOpen(true)}
            />
          )}

          {activePage === 'settings' && (
            <SettingsPage
              themePreference={themePreference}
              onChangeTheme={setThemePreference}
              session={session}
              onSessionUpdated={(next) => {
                setSession(next);
                saveAuthSession(next);
              }}
              onLogout={handleLogout}
            />
          )}
        </main>
      </div>

      {demoMode && (
        <Esp32SimulatorDrawer
          open={simulatorOpen}
          onClose={() => setSimulatorOpen(false)}
          doorStatus={data.doorStatus}
          activeOtp={otpState.status === 'active' ? data.otpData?.code : ''}
        />
      )}

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
