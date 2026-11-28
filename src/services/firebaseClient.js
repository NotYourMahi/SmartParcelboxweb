/**
 * Firebase REST + SSE (EventSource) Client for Authentication and Realtime Database.
 * Keeps administrative keys out of frontend source and uses standard Web API config via Vite env vars.
 */

const FIREBASE_CONFIG = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  databaseURL: (import.meta.env.VITE_FIREBASE_DATABASE_URL || '').replace(/\/+$/, ''),
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

const IDENTITY_BASE = 'https://identitytoolkit.googleapis.com/v1';

export function isFirebaseConfigured() {
  return Boolean(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.databaseURL);
}

export function getFirebaseSummary() {
  return {
    configured: isFirebaseConfigured(),
    projectId: FIREBASE_CONFIG.projectId || 'Not configured',
    databaseURL: FIREBASE_CONFIG.databaseURL || 'Local Demo Simulator',
  };
}

function mapFirebaseAuthError(code) {
  switch (code) {
    case 'INVALID_LOGIN_CREDENTIALS':
    case 'INVALID_PASSWORD':
    case 'EMAIL_NOT_FOUND':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'USER_DISABLED':
      return 'This owner account has been disabled.';
    case 'TOO_MANY_ATTEMPTS_TRY_LATER':
      return 'Too many failed login attempts. Please wait a moment and try again.';
    case 'WEAK_PASSWORD':
      return 'New password must be at least 6 characters long.';
    case 'CREDENTIAL_TOO_OLD_LOGIN_AGAIN':
      return 'For security, please log out and log back in before changing your password.';
    default:
      return code ? `Authentication error: ${code}` : 'Authentication failed.';
  }
}

export async function firebaseSignIn(email, password) {
  const res = await fetch(
    `${IDENTITY_BASE}/accounts:signInWithPassword?key=${encodeURIComponent(FIREBASE_CONFIG.apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    }
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(mapFirebaseAuthError(data?.error?.message));
  }
  return {
    uid: data.localId,
    email: data.email,
    idToken: data.idToken,
    refreshToken: data.refreshToken,
    expiresAt: Date.now() + Number(data.expiresIn || 3600) * 1000,
  };
}

export async function firebaseSendPasswordReset(email) {
  const res = await fetch(
    `${IDENTITY_BASE}/accounts:sendOobCode?key=${encodeURIComponent(FIREBASE_CONFIG.apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requestType: 'PASSWORD_RESET', email }),
    }
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(mapFirebaseAuthError(data?.error?.message));
  }
  return true;
}

export async function firebaseChangePassword(idToken, newPassword) {
  const res = await fetch(
    `${IDENTITY_BASE}/accounts:update?key=${encodeURIComponent(FIREBASE_CONFIG.apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken, password: newPassword, returnSecureToken: true }),
    }
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(mapFirebaseAuthError(data?.error?.message));
  }
  return {
    idToken: data.idToken,
    refreshToken: data.refreshToken,
    expiresAt: Date.now() + Number(data.expiresIn || 3600) * 1000,
  };
}

export async function firebaseRefreshSession(refreshToken) {
  const res = await fetch(
    `https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(FIREBASE_CONFIG.apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
      }),
    }
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error('Session expired. Please sign in again.');
  }
  return {
    idToken: data.id_token,
    refreshToken: data.refresh_token,
    expiresAt: Date.now() + Number(data.expires_in || 3600) * 1000,
  };
}

export async function rtdbRequest(path, idToken, method = 'GET', payload = undefined) {
  const authParam = idToken ? `?auth=${encodeURIComponent(idToken)}` : '';
  const url = `${FIREBASE_CONFIG.databaseURL}/${path}.json${authParam}`;
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: payload !== undefined ? JSON.stringify(payload) : undefined,
  });
  if (!res.ok) {
    throw new Error(`Firebase database request failed (${res.status})`);
  }
  return res.json();
}

export function subscribeRtdbRoot(idToken, onSnapshot, onError) {
  const authParam = idToken ? `?auth=${encodeURIComponent(idToken)}` : '';
  const url = `${FIREBASE_CONFIG.databaseURL}/.json${authParam}`;
  let currentData = {};
  const source = new EventSource(url);

  const handlePut = (event) => {
    try {
      const parsed = JSON.parse(event.data);
      if (!parsed || typeof parsed !== 'object') return;
      if (parsed.path === '/') {
        currentData = parsed.data && typeof parsed.data === 'object' ? parsed.data : {};
      } else {
        applyAtPath(currentData, parsed.path, parsed.data);
      }
      onSnapshot({ ...currentData });
    } catch {
      onError(new Error('Malformed update received from Firebase.'));
    }
  };

  const handlePatch = (event) => {
    try {
      const parsed = JSON.parse(event.data);
      if (!parsed || typeof parsed !== 'object' || typeof parsed.data !== 'object') return;
      const target = getOrCreateAtPath(currentData, parsed.path);
      Object.assign(target, parsed.data);
      onSnapshot({ ...currentData });
    } catch {
      onError(new Error('Malformed patch received from Firebase.'));
    }
  };

  source.addEventListener('put', handlePut);
  source.addEventListener('patch', handlePatch);
  source.onerror = () => {
    onError(new Error('Realtime Database stream interrupted. Reconnecting...'));
  };

  return () => {
    source.close();
  };
}

function applyAtPath(root, path, value) {
  const segments = path.split('/').filter(Boolean);
  if (segments.length === 0) return;
  let cursor = root;
  for (let i = 0; i < segments.length - 1; i += 1) {
    const key = segments[i];
    if (!cursor[key] || typeof cursor[key] !== 'object') {
      cursor[key] = {};
    }
    cursor = cursor[key];
  }
  const lastKey = segments[segments.length - 1];
  if (value === null) {
    delete cursor[lastKey];
  } else {
    cursor[lastKey] = value;
  }
}

function getOrCreateAtPath(root, path) {
  const segments = path.split('/').filter(Boolean);
  let cursor = root;
  for (const key of segments) {
    if (!cursor[key] || typeof cursor[key] !== 'object') {
      cursor[key] = {};
    }
    cursor = cursor[key];
  }
  return cursor;
}
