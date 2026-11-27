const storageKey = 'qr-everywhere.workspace';

export function getWorkspace() {
  return localStorage.getItem(storageKey) || '';
}

export function setWorkspace(key) {
  if (!/^[\da-f]{64}$/.test(key)) throw new Error('Enter a 64-character workspace key.');
  localStorage.setItem(storageKey, key);
}

function startWorkspace() {
  const key = Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, '0')).join('');
  setWorkspace(key);
  return key;
}

export const scanUrl = (id) => new URL('/q/' + id, location.origin).href;

export async function api(path = '', method = 'GET', body) {
  const key = getWorkspace() || (method === 'POST' ? startWorkspace() : '');
  if (!key) return { codes: [] };
  const response = await fetch('/api/codes' + path, { method, headers: { 'X-Workspace-Key': key }, body });
  if (response.status === 204) return;
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Could not reach your workspace.');
  return result;
}
