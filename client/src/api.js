const BASE = import.meta.env.VITE_API_URL || '';
export const getToken = () => localStorage.getItem('crm_token');
export const setToken = t => (t ? localStorage.setItem('crm_token', t) : localStorage.removeItem('crm_token'));

export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(BASE + '/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(getToken() && { Authorization: 'Bearer ' + getToken() }) },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && getToken()) { setToken(null); location.reload(); }
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}
