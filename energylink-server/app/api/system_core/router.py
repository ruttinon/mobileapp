from fastapi import APIRouter, Depends, HTTPException, Body
from typing import List, Optional, Dict, Any
from services.backend.auth import (
    get_current_user, is_admin, load_admins, save_admins,
    _load_project_users, _save_project_users, create_password_hash,
    PROJECTS_ROOT, ROOT
)
from fastapi import Query
from services.backend.api.audit.audit_logger import AuditLogger
import os
import json

router = APIRouter(prefix="/api/system", tags=["system_core"])
audit_logger = AuditLogger(PROJECTS_ROOT)

def assert_admin(username: str):
    if not is_admin(username):
        raise HTTPException(status_code=403, detail="Admin access required")

@router.get("/users")
def list_users(
    project_id: Optional[str] = Query(None),
    username: str = Depends(get_current_user)
):
    assert_admin(username)
    results = []
    
    # 1. Add Admins
    admins = load_admins()
    for uname, u in admins.items():
        results.append({
            "id": f"admin_{uname}",
            "username": uname,
            "display_name": u.get("display_name", uname),
            "role": "admin",
            "projects": ["*"] # Global access
        })
        
    # 2. Add Project Users (optionally filtered by project_id)
    if os.path.exists(PROJECTS_ROOT):
        target_projects = []
        if project_id:
            target_projects = [project_id]
        else:
            target_projects = [
                pid for pid in os.listdir(PROJECTS_ROOT)
                if os.path.isdir(os.path.join(PROJECTS_ROOT, pid))
                and ".__deleted__" not in pid
                and not pid.startswith(".")
            ]
        for pid in target_projects:
            p_path = os.path.join(PROJECTS_ROOT, pid)
            if not os.path.isdir(p_path):
                continue
            p_users = _load_project_users(pid)
            for uname, u in p_users.items():
                results.append({
                    "id": f"user_{pid}_{uname}",
                    "username": uname,
                    "display_name": u.get("display_name", uname),
                    "role": "user",
                    "projects": [pid]
                })
                
    return results

@router.post("/users")
def create_user(payload: dict = Body(...), username: str = Depends(get_current_user)):
    assert_admin(username)
    uname = str(payload.get("username") or "").strip().lower()
    pwd = str(payload.get("password") or "")
    display = str(payload.get("display_name") or uname)
    role = str(payload.get("role") or "user").lower()
    project_id = payload.get("project_id") # For user role

    if not uname or not pwd:
        raise HTTPException(status_code=400, detail="username and password required")

    creds = create_password_hash(pwd)
    user_entry = {
        "username": uname,
        "display_name": display,
        "role": role,
        "salt": creds["salt"],
        "password_hash": creds["password_hash"]
    }

    if role == "admin":
        admins = load_admins()
        if uname in admins:
            raise HTTPException(status_code=409, detail="Admin username exists")
        admins[uname] = user_entry
        save_admins(admins)
    else:
        if not project_id:
            raise HTTPException(status_code=400, detail="project_id required for user role")
        p_users = _load_project_users(project_id)
        if uname in p_users:
            raise HTTPException(status_code=409, detail="User exists in this project")
        p_users[uname] = user_entry
        _save_project_users(project_id, p_users)

    audit_logger.log_event("-", "system_core", username, "create_user", "user", uname, details={"role": role})
    return {"ok": True}

@router.put("/users/{user_id_str}")
def update_user(user_id_str: str, payload: dict = Body(...), username: str = Depends(get_current_user)):
    assert_admin(username)
    
    # Parse our synthetic ID (e.g., "admin_xxx" or "user_pid_xxx")
    if user_id_str.startswith("admin_"):
        target_uname = user_id_str[6:]
        admins = load_admins()
        if target_uname not in admins:
            raise HTTPException(status_code=404, detail="Admin not found")
        u = admins[target_uname]
        if "display_name" in payload: u["display_name"] = payload["display_name"]
        if "password" in payload and payload["password"]:
            creds = create_password_hash(payload["password"])
            u["salt"] = creds["salt"]
            u["password_hash"] = creds["password_hash"]
        admins[target_uname] = u
        save_admins(admins)
    elif user_id_str.startswith("user_"):
        parts = user_id_str.split("_")
        if len(parts) < 3:
            raise HTTPException(status_code=400, detail="Invalid user ID format")
        pid = parts[1]
        target_uname = "_".join(parts[2:])
        
        p_users = _load_project_users(pid)
        if target_uname not in p_users:
            raise HTTPException(status_code=404, detail="User not found in project")
        u = p_users[target_uname]
        if "display_name" in payload: u["display_name"] = payload["display_name"]
        if "password" in payload and payload["password"]:
            creds = create_password_hash(payload["password"])
            u["salt"] = creds["salt"]
            u["password_hash"] = creds["password_hash"]
        p_users[target_uname] = u
        _save_project_users(pid, p_users)
    else:
        raise HTTPException(status_code=400, detail="Invalid user ID")

    audit_logger.log_event("-", "system_core", username, "update_user", "user", user_id_str)
    return {"ok": True}

@router.delete("/users/{user_id_str}")
def delete_user(user_id_str: str, confirm: Optional[bool] = False, username: str = Depends(get_current_user)):
    assert_admin(username)
    if not confirm:
        raise HTTPException(status_code=400, detail="Confirmation required")

    if user_id_str.startswith("admin_"):
        target_uname = user_id_str[6:]
        admins = load_admins()
        if target_uname in admins:
            del admins[target_uname]
            save_admins(admins)
    elif user_id_str.startswith("user_"):
        parts = user_id_str.split("_")
        if len(parts) < 3:
            raise HTTPException(status_code=400, detail="Invalid user ID format")
        pid = parts[1]
        target_uname = "_".join(parts[2:])
        p_users = _load_project_users(pid)
        if target_uname in p_users:
            del p_users[target_uname]
            _save_project_users(pid, p_users)
            
    audit_logger.log_event("-", "system_core", username, "delete_user", "user", user_id_str)
    return {"ok": True}

@router.get("/projects")
def list_projects(username: str = Depends(get_current_user)):
    assert_admin(username)
    results = []
    if os.path.exists(PROJECTS_ROOT):
        for pid in os.listdir(PROJECTS_ROOT):
            p_path = os.path.join(PROJECTS_ROOT, pid)
            if not os.path.isdir(p_path): continue
            if ".__deleted__" in pid or pid.startswith("."): continue
            
            project_json = os.path.join(p_path, "Project.json")
            name = pid
            desc = ""
            if os.path.exists(project_json):
                try:
                    with open(project_json, 'r', encoding='utf-8') as f:
                        data = json.load(f)
                        name = data.get("project_name", pid)
                        desc = data.get("description", "")
                except: pass
            
            p_users = _load_project_users(pid)
            results.append({
                "id": pid,
                "project_key": pid,
                "name": name,
                "description": desc,
                "users": list(p_users.keys())
            })
    return results

@router.post("/projects")
def create_project(payload: dict = Body(...), username: str = Depends(get_current_user)):
    assert_admin(username)
    key = str(payload.get("project_key") or "").strip()
    name = str(payload.get("name") or key)
    desc = str(payload.get("description") or "")
    
    if not key:
        raise HTTPException(status_code=400, detail="project_key required")
    
    path = os.path.join(PROJECTS_ROOT, key)
    if os.path.exists(path):
        raise HTTPException(status_code=409, detail="Project already exists")
    
    os.makedirs(path, exist_ok=True)
    
    # Initial Project.json
    meta = {
        "project_name": name,
        "project_id": key,
        "description": desc
    }
    with open(os.path.join(path, "Project.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2, ensure_ascii=False)
        
    # Initial users.json
    with open(os.path.join(path, "users.json"), "w", encoding="utf-8") as f:
        json.dump({}, f)

    audit_logger.log_event(key, "system_core", username, "create_project", "project", key)
    return {"ok": True}

@router.put("/projects/{project_id}")
def update_project(project_id: str, payload: dict = Body(...), username: str = Depends(get_current_user)):
    assert_admin(username)
    path = os.path.join(PROJECTS_ROOT, project_id)
    pj_path = os.path.join(path, "Project.json")
    
    if not os.path.exists(pj_path):
        raise HTTPException(status_code=404, detail="Project not found")
        
    try:
        with open(pj_path, "r", encoding="utf-8") as f:
            data = json.load(f)
    except:
        data = {}
        
    if "name" in payload: data["project_name"] = payload["name"]
    if "description" in payload: data["description"] = payload["description"]
    
    with open(pj_path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
        
    audit_logger.log_event(project_id, "system_core", username, "update_project", "project", project_id)
    return {"ok": True}

@router.delete("/projects/{project_id}")
def delete_project(project_id: str, confirm: Optional[bool] = False, username: str = Depends(get_current_user)):
    assert_admin(username)
    if not confirm:
        raise HTTPException(status_code=400, detail="Confirmation required")
        
    path = os.path.join(PROJECTS_ROOT, project_id)
    if not os.path.isdir(path):
        raise HTTPException(status_code=404, detail="Project not found")
        
    # Log BEFORE deletion to avoid writing to a removed project's audit DB
    try:
        audit_logger.log_event(project_id, "system_core", username, "delete_project", "project", project_id)
    except Exception:
        # Do not block deletion if audit logging fails
        pass

    # If this is currently active project, clear it to reduce file locking
    try:
        from services.backend import shared_state
        active = shared_state.load_active().get("active")
        if active == project_id:
            shared_state.save_active("")
    except Exception:
        pass

    # Prefer rename first to remove from UI immediately; then background cleanup can handle actual deletion
    import shutil, time, stat
    try:
        trashed = f"{path}.__deleted__{int(time.time())}"
        os.replace(path, trashed)
        return {"ok": True, "renamed_to": os.path.basename(trashed)}
    except Exception:
        # If rename fails, try rmtree with onerror that clears readonly flags
        def _onerror(func, p, exc_info):
            try:
                os.chmod(p, stat.S_IWRITE)
                func(p)
            except Exception:
                pass
        try:
            shutil.rmtree(path, onerror=_onerror)
        except Exception as e2:
            raise HTTPException(status_code=500, detail=f"Delete failed: {e2}")
    
    return {"ok": True}

@router.post("/projects/{project_id}/users/{user_id_str}")
def add_user_to_project(project_id: str, user_id_str: str, username: str = Depends(get_current_user)):
    assert_admin(username)
    # This UI action in SystemCore usually means "map a global user to a project"
    # In our new model, we'll duplicate the user into the project's users.json if they exist elsewhere
    
    # Find the source user
    source_user = None
    if user_id_str.startswith("admin_"):
        target_uname = user_id_str[6:]
        admins = load_admins()
        source_user = admins.get(target_uname)
    elif user_id_str.startswith("user_"):
        parts = user_id_str.split("_")
        if len(parts) >= 3:
            src_pid = parts[1]
            src_uname = "_".join(parts[2:])
            src_p_users = _load_project_users(src_pid)
            source_user = src_p_users.get(src_uname)
            
    if not source_user:
        raise HTTPException(status_code=404, detail="Source user not found")
        
    # Add to target project
    p_users = _load_project_users(project_id)
    p_users[source_user["username"]] = source_user
    _save_project_users(project_id, p_users)
    
    audit_logger.log_event(project_id, "system_core", username, "add_user_to_project", "user", user_id_str)
    return {"ok": True}

@router.delete("/projects/{project_id}/users/{user_id_str}")
def remove_user_from_project(project_id: str, user_id_str: str, username: str = Depends(get_current_user)):
    assert_admin(username)
    
    target_uname = None
    if user_id_str.startswith("admin_"):
        target_uname = user_id_str[6:]
    elif user_id_str.startswith("user_"):
        parts = user_id_str.split("_")
        if len(parts) >= 3:
            target_uname = "_".join(parts[2:])
            
    if not target_uname:
        raise HTTPException(status_code=400, detail="Invalid user ID")
        
    p_users = _load_project_users(project_id)
    if target_uname in p_users:
        del p_users[target_uname]
        _save_project_users(project_id, p_users)
        
    audit_logger.log_event(project_id, "system_core", username, "remove_user_from_project", "user", user_id_str)
    return {"ok": True}
