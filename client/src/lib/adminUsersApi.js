const API_BASE = (import.meta.env.VITE_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');

async function request(path, token, options = {}) {
  const response = await fetch(`${API_BASE}/api/admin/users${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error?.message || body.message || 'User management request failed.');
  return body;
}
export const listAdminUsers = (token) => request('', token);
export const inviteAdminUser = (token, payload) => request('/invite', token, { method: 'POST', body: JSON.stringify(payload) });
export const updateAdminUserRole = (token, id, role) => request(`/${encodeURIComponent(id)}/role`, token, { method: 'PATCH', body: JSON.stringify({ role }) });
export const banAdminUser = (token, id, payload) => request(`/${encodeURIComponent(id)}/ban`, token, { method: 'POST', body: JSON.stringify(payload) });
export const enableAdminUser = (token, id) => request(`/${encodeURIComponent(id)}/enable`, token, { method: 'POST' });
export const resendAdminUserInvitation = (token, id) => request(`/${encodeURIComponent(id)}/resend-invite`, token, { method: 'POST' });
