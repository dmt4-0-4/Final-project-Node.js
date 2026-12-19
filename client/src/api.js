const BASE = import.meta.env.VITE_API_URL ?? '';

export async function api(path, { token, body, method = body ? 'POST' : 'GET' } = {}) {
  const res = await fetch(`${BASE}/api${path}`, {
    method,
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const details = data?.details?.map((d) => `${d.path.join('.')}: ${d.message}`).join('; ');
    const error = new Error(details || data?.error || 'Server unavailable');
    error.status = res.status;
    throw error;
  }
  return data;
}