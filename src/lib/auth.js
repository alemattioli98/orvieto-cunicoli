// ── Client-side auth (PROTOTYPE only) ──────────────────────────────────────
// This is a standalone app with no backend, so "authentication" lives entirely
// in localStorage and is trivially bypassable. It is meant to gate the UI by
// role for a demo/prototype tour — NOT real security. Do not store secrets here.

const USERS_KEY = 'orvieto_users';
const SESSION_KEY = 'orvieto_session';

// Roles: 'admin' and 'editor' can open the editor; 'utente' is view-only.
export const ROLES = ['admin', 'editor', 'utente'];

const DEFAULT_USERS = [
  { username: 'admin',  password: 'admin123',  role: 'admin',  name: 'Amministratore' },
  { username: 'editor', password: 'editor123', role: 'editor', name: 'Editor' },
  { username: 'utente', password: 'utente123', role: 'utente', name: 'Visitatore' },
];

export function loadUsers() {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* fall through to seed */ }
  try { localStorage.setItem(USERS_KEY, JSON.stringify(DEFAULT_USERS)); } catch { /* ignore */ }
  return DEFAULT_USERS;
}

export function login(username, password) {
  const u = loadUsers().find(
    (x) => x.username.toLowerCase() === String(username).trim().toLowerCase() && x.password === password
  );
  if (!u) return null;
  const session = { username: u.username, role: u.role, name: u.name, at: Date.now() };
  try { localStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch { /* ignore */ }
  return session;
}

export function logout() {
  try { localStorage.removeItem(SESSION_KEY); } catch { /* ignore */ }
}

export function getSession() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch { return null; }
}

export const canEdit = (role) => role === 'admin' || role === 'editor';
