from fastapi import APIRouter, HTTPException, Body, Depends, Cookie, Header
from typing import Optional, List, Dict, Any
import os, json, uuid, datetime
from services.backend.auth import get_current_user, is_admin, verify_project_access
router = APIRouter()

def _root():
    import sys
    if getattr(sys, 'frozen', False):
        return os.path.dirname(sys.executable)
    return os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..', '..'))

ROOT = _root()
DATA_DIR = os.path.join(ROOT, 'services', 'backend', 'data')
os.makedirs(DATA_DIR, exist_ok=True)
JOBS_FILE = os.path.join(DATA_DIR, 'service_jobs.json')

PHASES = ["ordered", "contacted", "scheduled", "installing", "verifying", "completed"]

def _load_jobs() -> List[Dict[str, Any]]:
    if not os.path.exists(JOBS_FILE):
        return []
    try:
        return json.loads(open(JOBS_FILE, 'r', encoding='utf-8').read())
    except Exception:
        return []

def _save_jobs(items: List[Dict[str, Any]]):
    try:
        with open(JOBS_FILE, 'w', encoding='utf-8') as f:
            json.dump(items, f, ensure_ascii=False, indent=2)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

def _sessions_file_path():
    return os.path.join(ROOT, 'sessions.json')

# Removed local get_current_user_dep as we use the global one from auth.py

@router.get('/jobs')
def list_jobs(project_id: Optional[str] = None, username: str = Depends(get_current_user)):
    if project_id:
        verify_project_access(project_id, username)
    items = _load_jobs()
    out = [j for j in items if str(j.get('username')) == str(username)]
    if project_id:
        out = [j for j in out if str(j.get('project_id')) == str(project_id)]
    out.sort(key=lambda x: x.get('created_at') or '', reverse=True)
    return {"items": out}

@router.get('/jobs/all')
def list_all_jobs(project_id: Optional[str] = None, username: str = Depends(get_current_user)):
    if not is_admin(username):
        raise HTTPException(status_code=403, detail=f"Forbidden: You ({username}) do not have admin privileges")
    if project_id:
        # Admin can view any project, but we can still check if it exists or just log
        pass
    # Admin endpoint to list all jobs, optionally filtered by project
    items = _load_jobs()
    if project_id:
        out = [j for j in items if str(j.get('project_id')) == str(project_id)]
    else:
        out = items
    out.sort(key=lambda x: x.get('created_at') or '', reverse=True)
    return {"items": out}

@router.post('/jobs/create')
def create_job(payload: dict = Body(...), username: str = Depends(get_current_user)):
    pid = payload.get('project_id')
    if pid:
        verify_project_access(pid, username)
    # payload: {order_id?, project_id?, title?, note?}
    items = _load_jobs()
    jid = uuid.uuid4().hex
    job = {
        "id": jid,
        "username": username,
        "project_id": payload.get('project_id'),
        "order_id": payload.get('order_id'),
        "title": payload.get('title') or "ติดตั้งระบบ",
        "note": payload.get('note'),
        "phase": "ordered",
        "history": [{"phase": "ordered", "time": datetime.datetime.utcnow().isoformat() + "Z"}],
        "created_at": datetime.datetime.utcnow().isoformat() + "Z"
    }
    items.append(job)
    _save_jobs(items)
    
    # Notify User
    try:
        from services.backend.api.notification.notification_router import create_notification_internal
        # Notify User
        create_notification_internal(
            username=username,
            project_id=payload.get('project_id'),
            title="ได้รับคำร้องบริการ",
            message=f"เราได้รับคำร้อง '{job['title']}' แล้ว เจ้าหน้าที่จะติดต่อกลับเร็วๆ นี้",
            type="info"
        )
        # Notify Admin
        create_notification_internal(
            username="admin",
            project_id=payload.get('project_id'),
            title="มีคำร้องบริการใหม่",
            message=f"คำร้อง '{job['title']}' จากคุณ {username}",
            type="warning"
        )
        
        # Email Admin
        from services.backend.api.email.email_service import send_email, ADMIN_EMAIL
        send_email(ADMIN_EMAIL, f"New Service Request: {job['title']}", f"User: {username}\nProject: {payload.get('project_id')}\nNote: {job.get('note')}")

    except Exception as e:
        print(f"Failed to create notification: {e}")

    return {"ok": True, "job_id": jid}

@router.post('/jobs/update/{job_id}')
def update_job(job_id: str, payload: dict = Body(...), username: str = Depends(get_current_user)):
    items = _load_jobs()
    for j in items:
        if j.get('id') == job_id:
            # Check permission: Must be job owner OR Admin
            is_job_admin = is_admin(username)
            is_owner = str(j.get('username')) == str(username)
            
            if not is_job_admin and not is_owner:
                 raise HTTPException(status_code=403, detail=f"Forbidden: You ({username}) are not authorized to update this job")
            next_phase = payload.get('phase')
            if next_phase and next_phase in PHASES:
                j['phase'] = next_phase
                j.setdefault('history', []).append({"phase": next_phase, "time": datetime.datetime.utcnow().isoformat() + "Z"})
                
                # Notify User of Status Change
                try:
                    from services.backend.api.notification.notification_router import create_notification_internal
                    create_notification_internal(
                        username=j.get('username'), # Notify the job owner
                        project_id=j.get('project_id'),
                        title="สถานะบริการอัพเดท",
                        message=f"งาน '{j.get('title')}' เปลี่ยนสถานะเป็น: {next_phase}",
                        type="alert"
                    )
                except Exception:
                    pass

            if 'note' in payload:
                j['note'] = payload.get('note')
            if 'appointment_date' in payload:
                j['appointment_date'] = payload.get('appointment_date')
                
                # Notify User of Appointment
                try:
                    from services.backend.api.notification.notification_router import create_notification_internal
                    create_notification_internal(
                        username=j.get('username'),
                        project_id=j.get('project_id'),
                        title="นัดหมายบริการ",
                        message=f"ยืนยันนัดหมายสำหรับ '{j.get('title')}' วันที่ {payload.get('appointment_date')}",
                        type="alert"
                    )
                except Exception:
                    pass
            
            _save_jobs(items)
            return {"ok": True}
    raise HTTPException(status_code=404, detail="Job not found")
