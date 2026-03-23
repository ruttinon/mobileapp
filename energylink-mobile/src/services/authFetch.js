export function getAuthHeaders() {
  const headers = { 'Content-Type': 'application/json' }
  const token = sessionStorage.getItem('auth_token') || localStorage.getItem('auth_token')
  if (token) headers['Authorization'] = `Bearer ${token}`
  return headers
}

export async function authFetch(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    credentials: 'include',
    headers: { ...getAuthHeaders(), ...(options.headers || {}) }
  })
  if (res.status === 401) {
    try {
      localStorage.removeItem('auth_token')
      localStorage.removeItem('selectedProject')
      localStorage.removeItem('selectedDevice')
      localStorage.removeItem('isAdminMode')
      sessionStorage.clear()
      const isLogin = (window.location.pathname || '').toLowerCase().includes('/login')
      if (!isLogin) window.location.replace('/login')
    } catch {}
    throw new Error('401 Unauthorized')
  }
  return res
}

export async function fetchWithAuth(endpoint, options = {}) {
  const res = await authFetch(endpoint, options)
  if (!res.ok) throw new Error(`API Error: ${res.status}`)
  return res.json()
}
