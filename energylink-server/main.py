"""
EnergyLink Server – Entry Point
รัน: python main.py
"""

import sys
import os
import types

# ---- Paths ----
SERVER_DIR  = os.path.dirname(os.path.abspath(__file__))   # .../energylink-server

# 1. เพิ่ม energylink-server/
if SERVER_DIR not in sys.path:
    sys.path.insert(0, SERVER_DIR)

# 2. สร้าง Virtual Package ให้ services.backend ชี้ไปที่ app/
import app  # โหลด app folder จริงขึ้นมาก่อน

if 'services' not in sys.modules:
    # สร้าง dummy module ชื่อ services
    services_mod = types.ModuleType('services')
    sys.modules['services'] = services_mod
else:
    services_mod = sys.modules['services']

# ผูกให้ services.backend ชี้ไปที่ app
sys.modules['services.backend'] = app
setattr(services_mod, 'backend', app)

# ตอนนี้ทุกคำสั่ง `import services.backend.xxx` จะไปโหลดจาก `app/xxx` แทน!
print("[EnergyLink Server] Virtual module 'services.backend' mapped to 'app' successfully.")

# Load .env
from dotenv import load_dotenv
load_dotenv(os.path.join(SERVER_DIR, ".env"))

import uvicorn
from app.fastapi_app import app as fastapi_app  # noqa: F401

if __name__ == "__main__":
    port = int(os.getenv("SERVER_PORT", "5000"))
    host = os.getenv("SERVER_HOST", "0.0.0.0")
    print(f"[EnergyLink Server] Starting on http://{host}:{port}")
    uvicorn.run(
        "app.fastapi_app:app",
        host=host,
        port=port,
        reload=False,
        log_level="info",
    )
