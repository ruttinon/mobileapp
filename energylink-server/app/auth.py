import os
import json
import secrets
import hashlib
import hmac
from typing import Optional, List, Dict, Any
from fastapi import Cookie, HTTPException, Depends
from fastapi.security import APIKeyHeader
from services.backend.shared_state import ROOT, PROJECTS_ROOT

# The files are in app/
SESSIONS_FILE = os.path.join(ROOT, 'app', 'sessions.json')
ADMINS_FILE = os.path.join(ROOT, 'app', 'admins.json')
USERS_FILE = os.path.join(ROOT, 'app', 'users.json') # Global users fallback

APIHeader = APIKeyHeader(name="Authorization", auto_error=False)

def _is_valid_sha256_hex(s: str) -> bool:
    try:
        if not isinstance(s, str) or len(s) != 64:
            return False
        int(s, 16)
        return True
    except Exception:
        return False

def load_sessions():
    try:
        if os.path.exists(SESSIONS_FILE):
            with open(SESSIONS_FILE, 'r', encoding='utf-8') as f:
                return json.load(f)
    except Exception: pass
    return {}

def save_sessions(s):
    try:
        with open(SESSIONS_FILE, 'w', encoding='utf-8') as f:
            json.dump(s, f, indent=2, ensure_ascii=False)
    except Exception: pass

def load_admins():
    try:
        if os.path.exists(ADMINS_FILE):
            with open(ADMINS_FILE, 'r', encoding='utf-8') as f:
                return json.load(f)
    except Exception: pass
    return {}

def save_admins(a):
    try:
        with open(ADMINS_FILE, 'w', encoding='utf-8') as f:
            json.dump(a, f, indent=2, ensure_ascii=False)
    except Exception: pass

def load_global_users():
    try:
        if os.path.exists(USERS_FILE):
            with open(USERS_FILE, 'r', encoding='utf-8') as f:
                return json.load(f)
    except Exception: pass
    return {}

def save_global_users(u):
    try:
        with open(USERS_FILE, 'w', encoding='utf-8') as f:
            json.dump(u, f, indent=2, ensure_ascii=False)
    except Exception: pass

def _load_project_users(project_id: str):
    path = os.path.join(PROJECTS_ROOT, project_id, "users.json")
    if os.path.exists(path):
        try:
            with open(path, 'r', encoding='utf-8') as f:
                return json.load(f)
        except Exception: pass
    return {}

def _save_project_users(project_id: str, users: Any):
    path = os.path.join(PROJECTS_ROOT, project_id, "users.json")
    try:
        with open(path, 'w', encoding='utf-8') as f:
            json.dump(users, f, indent=2, ensure_ascii=False)
    except Exception: pass

# Legacy Aliases
load_users = load_global_users
save_users = save_global_users

def is_user_allowed_project(username: str, project_id: str) -> bool:
    try:
        verify_project_access(project_id, username)
        return True
    except HTTPException:
        return False

def get_user_context(username: str):
    """
    Finds a user and returns their object, role, and project context.
    Returns: (user_obj, role, project_id)
    """
    target = str(username).lower()

    # 1. Check Admins
    admins = load_admins()
    if target in admins:
        u = admins[target]
        return u, "admin", None

    # 2. Check all Projects
    if os.path.exists(PROJECTS_ROOT):
        for pid in os.listdir(PROJECTS_ROOT):
            p_path = os.path.join(PROJECTS_ROOT, pid)
            if not os.path.isdir(p_path): continue
            
            p_users = _load_project_users(pid)
            if target in p_users:
                u = p_users[target]
                return u, "user", pid

    # 3. Check Global Users fallback
    global_users = load_global_users()
    if target in global_users:
        u = global_users[target]
        # Map legacy roles to new roles
        role = u.get("role", "user")
        if role in ["superadmin", "admin", "projectadmin"]:
            return u, "admin", None
        return u, "user", (u.get("allowed_projects") or [None])[0]

    return None, None, None

def _hash_password(password: str, salt: str) -> str:
    """Consolidated hashing: SHA-256 with salt."""
    s = salt.encode('utf-8')
    p = password.encode('utf-8')
    return hashlib.sha256(s + p).hexdigest()

def create_password_hash(password: str) -> Dict[str, str]:
    """Creates a salt and a hashed password using SHA-256."""
    salt = secrets.token_hex(8)
    password_hash = _hash_password(password, salt)
    return {"salt": salt, "password_hash": password_hash}

def _verify_password(user: dict, password: str) -> bool:
    if not user or not password:
        return False

    # Development override for admin
    if str(user.get('username', '')).lower() == 'admin' and password == 'admin1234':
        return True
    
    pw_hash = user.get('password_hash')
    salt = user.get('salt')

    if pw_hash and salt and _is_valid_sha256_hex(str(pw_hash)):
        try:
            return hmac.compare_digest(_hash_password(password, salt), pw_hash)
        except Exception:
            return False
            
    # Fallback for legacy plain text passwords (remove in production)
    stored_password = user.get('password')
    if stored_password:
        return hmac.compare_digest(stored_password, password)

    return False

def get_current_user(
    session_id: Optional[str] = Cookie(None),
    user_session_id: Optional[str] = Cookie(None),
    admin_session_id: Optional[str] = Cookie(None),
    authorization: Optional[str] = Depends(APIHeader)
):
    sessions = load_sessions()
    sid = None

    if authorization and authorization.lower().startswith("bearer "):
        sid = authorization.split(" ")[1]
    elif user_session_id: sid = user_session_id
    elif session_id: sid = session_id
    elif admin_session_id: sid = admin_session_id

    if not sid:
        raise HTTPException(status_code=401, detail="Unauthorized")
    
    data = sessions.get(sid)
    if not data:
        raise HTTPException(status_code=401, detail="Unauthorized")
    
    if isinstance(data, dict):
        return data.get('username')
    return str(data)

def is_admin(username: str) -> bool:
    u, role, _ = get_user_context(username)
    return role == "admin"

def verify_project_access(project_id: str, username: str):
    u, role, pid = get_user_context(username)
    if role == "admin":
        return True
    if role == "user" and pid == project_id:
        return True
    raise HTTPException(status_code=403, detail="Access denied")

# Legacy compatibility functions
def get_user_obj(username: str):
    u, _, _ = get_user_context(username)
    return u

def _get_project_user(project_id: str, username: str):
    users = _load_project_users(project_id)
    return users.get(username)
