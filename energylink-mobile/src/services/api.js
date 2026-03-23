/**
 * EnergyLink Mobile – API Service
 * ใช้ JWT Bearer Token (ไม่ใช้ Cookie)
 * Server URL กำหนดผ่าน .env -> VITE_SERVER_URL
 */

const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://192.168.1.52:5000'

// ==================== Token Management ====================

const TOKEN_KEY = 'el_access_token'
const USER_KEY  = 'el_user'

export const token = {
    get: () => localStorage.getItem(TOKEN_KEY),
    set: (t) => localStorage.setItem(TOKEN_KEY, t),
    clear: () => { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(USER_KEY) },
}

export const currentUser = {
    get: () => { try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null') } catch { return null } },
    set: (u) => localStorage.setItem(USER_KEY, JSON.stringify(u)),
}

/** Header object สำหรับทุก request ที่ต้อง auth */
export const authHeaders = () => ({
    'Content-Type': 'application/json',
    ...(token.get() ? { 'Authorization': `Bearer ${token.get()}` } : {}),
})

// ==================== Base fetch ====================

async function apiFetch(path, options = {}) {
    const url = `${SERVER_URL}${path}`
    const res = await fetch(url, {
        ...options,
        credentials: 'include',
        headers: { ...authHeaders(), ...(options.headers || {}) }
    })

    if (res.status === 401) {
        token.clear()
        window.location.href = '/login'
        return
    }

    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.message || data.detail || `HTTP ${res.status}`)
    return data
}

// ==================== Auth ====================

/**
 * Login – ส่งข้อมูลไปที่ /api/auth/token (JWT)
 * return { username, role, selected_project }
 */
export async function login(username, password, project_id = null) {
    try {
        const data = await apiFetch('/api/auth/token', {
            method: 'POST',
            body: JSON.stringify({ username, password, project_id })
        })
        token.set(data.access_token)
        currentUser.set({ username: data.username, role: data.role, project_id: data.selected_project })
        return data
    } catch (e) {
        const res = await fetch(`${SERVER_URL}/api/login`, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password, project_id })
        })
        if (!res.ok) {
            let msg = 'Login failed'
            try { const err = await res.json(); msg = err.message || msg } catch {}
            throw new Error(msg)
        }
        const data = await res.json().catch(() => ({}))
        currentUser.set({ username: data.username || username, role: data.role || 'user', project_id: data.selected_project || project_id })
        return data
    }
}

export async function logout() {
    try { await apiFetch('/api/logout', { method: 'POST' }) } catch { /* ignore */ }
    token.clear()
}

export async function getMe() {
    return apiFetch('/api/user/me')
}

// ==================== Projects ====================

export const projects = {
    list: () => apiFetch('/api/projects'),
    getActive: () => apiFetch('/api/active'),
}

// ==================== Readings / Live Data ====================

export const readings = {
    get: (project_id) => apiFetch(`/api/readings?project_id=${project_id}`),
    history: (project_id, device, register, from, to) =>
        apiFetch(`/api/history?project_id=${project_id}&device=${device}&register=${register}&from=${from}&to=${to}`),
}

// ==================== Alerts ====================

export const alerts = {
    list: (project_id) => apiFetch(`/api/alert/list?project_id=${project_id}`),
    acknowledge: (project_id, alert_id) =>
        apiFetch(`/api/alert/${alert_id}/ack?project_id=${project_id}`, { method: 'POST' }),
}

// ==================== Profile ====================

export const profile = {
    get: (project_id) => apiFetch(`/api/user/profile?project_id=${project_id}`),
    update: (project_id, data) =>
        apiFetch(`/api/user/profile?project_id=${project_id}`, { method: 'POST', body: JSON.stringify(data) }),
    changePassword: (data) =>
        apiFetch('/api/user/change_password', { method: 'POST', body: JSON.stringify(data) }),
}

// ==================== getServerUrl (for debugging) ====================
export const getServerUrl = () => SERVER_URL
