import { arabicError } from './arabic-error.js';

const storageKey = 'qr-everywhere.workspace';

export function getWorkspace() {
  return localStorage.getItem(storageKey) || '';
}

export function setWorkspace(key) {
  if (!/^[\da-f]{64}$/.test(key)) throw new Error('أدخل مفتاح مساحة عمل من ٦٤ حرفًا أو رقمًا.');
  localStorage.setItem(storageKey, key);
}

function startWorkspace() {
  const key = Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, '0')).join('');
  setWorkspace(key);
  return key;
}

export function clearWorkspace() {
  localStorage.removeItem(storageKey);
}

export const scanUrl = (id) => new URL('/q/' + id, location.origin).href;

export async function api(path = '', method = 'GET', body) {
  const key = getWorkspace() || (method === 'POST' ? startWorkspace() : '');
  const response = await fetch('/api/codes' + path, { method, headers: key ? { 'X-Workspace-Key': key } : {}, body });
  if (response.status === 204) return;
  const result = await response.json();
  if (!response.ok) throw new Error(arabicError(result.error, 'تعذّر الوصول إلى مساحة العمل.'));
  return result;
}

export async function authRequest(path, method = 'GET', data) {
  const key = getWorkspace();
  const response = await fetch('/api/auth' + path, {
    method, headers: { ...(key ? { 'X-Workspace-Key': key } : {}), ...(data ? { 'Content-Type': 'application/json' } : {}) },
    body: data ? JSON.stringify(data) : undefined,
  });
  const result = await response.json();
  if (!response.ok) throw new Error(arabicError(result.error, 'تعذّر فتح حسابك.'));
  return result;
}
