from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, declarative_base, Session
import os
import sys

# Determine Helper
if getattr(sys, 'frozen', False):
    ROOT_DIR = os.path.dirname(sys.executable)
else:
    ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))

PROJECTS_DIR = os.path.join(ROOT_DIR, 'projects')

# Base Model
Base = declarative_base()

def get_project_db_path(project_id: str):
    from datetime import datetime
    now = datetime.now()
    year_dir = os.path.join(PROJECTS_DIR, project_id, "data", now.strftime("%Y"))
    os.makedirs(year_dir, exist_ok=True)
    return os.path.join(year_dir, f"billing_{now.strftime('%Y_%m')}.db")

def get_project_engine(project_id: str):
    db_path = get_project_db_path(project_id)
    # Use check_same_thread=False for SQLite in web context
    return create_engine(f"sqlite:///{db_path}", connect_args={"check_same_thread": False})

def get_project_session(project_id: str) -> Session:
    engine = get_project_engine(project_id)
    # Ensure tables exist
    try:
        Base.metadata.create_all(bind=engine)
        print(f"[BILLING][DB] Ready for project {project_id} at {get_project_db_path(project_id)}")
        try:
            with engine.connect() as conn:
                # Check columns for billing_config (SQLite)
                cols = set()
                try:
                    res = conn.execute(text("PRAGMA table_info('billing_config')"))
                    cols = {row[1] for row in res} if res else set()
                except Exception:
                    cols = set()
                # Add missing columns
                if 'due_day' not in cols:
                    try:
                        conn.execute(text("ALTER TABLE billing_config ADD COLUMN due_day INTEGER DEFAULT 5"))
                        print("[BILLING][DB] Migrated: add billing_config.due_day")
                    except Exception as e:
                        print(f"[BILLING][DB] Migration due_day failed: {e}")
                if 'promptpay_phone' not in cols:
                    try:
                        conn.execute(text("ALTER TABLE billing_config ADD COLUMN promptpay_phone TEXT DEFAULT '0812345678'"))
                        print("[BILLING][DB] Migrated: add billing_config.promptpay_phone")
                    except Exception as e:
                        print(f"[BILLING][DB] Migration promptpay_phone failed: {e}")
                # Invoices new columns
                try:
                    res2 = conn.execute(text("PRAGMA table_info('invoices')"))
                    inv_cols = {row[1] for row in res2} if res2 else set()
                    for col_def in [
                        ("slip_path", "TEXT"),
                        ("payment_date", "DATETIME"),
                        ("verification_date", "DATETIME"),
                        ("verified_by", "TEXT"),
                        ("verification_remark", "TEXT"),
                    ]:
                        if col_def[0] not in inv_cols:
                            try:
                                conn.execute(text(f"ALTER TABLE invoices ADD COLUMN {col_def[0]} {col_def[1]}"))
                                print(f"[BILLING][DB] Migrated: add invoices.{col_def[0]}")
                            except Exception as e:
                                print(f"[BILLING][DB] Migration invoices.{col_def[0]} failed: {e}")
                except Exception:
                    pass
        except Exception as e:
            print(f"[BILLING][DB] Migration check failed: {e}")
    except Exception as e:
        print(f"[BILLING][DB] Init failed for {project_id}: {e}")
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    return SessionLocal()

# Dependency for FastAPI
# Note: For dependencies we often need the REQUEST to know the project_id.
# But existing code injects 'get_db'. We need to be careful.
# If we change 'get_db', we break existing injection unless we check request.

# Strategy: Maintain 'get_db' for backward compatibility OR update all routers.
# Since routers extract 'project_id' from query/path, they should explicitly ask for a session for that project.
# BUT, Dependency Injection usually resolves BEFORE the function body.

# Temporary Global Fallback (for code that hasn't been migrated yet)
DEFAULT_DB_PATH = os.path.join("services", "backend", "data", "billing.db")
default_engine = create_engine(f"sqlite:///{DEFAULT_DB_PATH}", connect_args={"check_same_thread": False})
DefaultSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=default_engine)

def get_db():
    # ⚠️ LEGACY GLOBAL DB (Deprecated)
    # We should move away from this. 
    # But for now, to prevent crash:
    db = DefaultSessionLocal()
    try:
        yield db
    finally:
        db.close()
