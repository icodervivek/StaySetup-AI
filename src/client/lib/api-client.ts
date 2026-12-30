export async function api<T>(url: string, options?: RequestInit): Promise<T> {
  const ownerToken = typeof window !== 'undefined' ? window.localStorage.getItem('roomnexa.ownerToken') : null;
  const response = await fetch(url, { ...options, headers: { accept: 'application/json', 'content-type': 'application/json', ...(ownerToken ? { 'x-owner-token': ownerToken } : {}), ...(options?.headers || {}) } });
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() as { error?: string; details?: Array<{ message?: string }> } : null;
  if (!response.ok) {
    const detail = data?.details?.map(item => item.message).filter(Boolean).join(' ');
    throw new Error(detail || data?.error || `Request failed with status ${response.status}`);
  }
  if (!data) throw new Error('The server returned an unexpected response.');
  return data as T;
}
