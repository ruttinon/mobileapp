# EnergyLink Server - Backend API

## Quick Start

### 1. Install Dependencies

```bash
pip install -r requirements.txt
```

### 2. Configure Environment

Create or edit `.env`:

```env
SERVER_HOST=0.0.0.0
SERVER_PORT=5000
```

### 3. Run Server

```bash
python main.py
```

Server starts on: **http://localhost:5000**

## Project Structure

```
energylink-server/
├── app/                          # Core FastAPI application
│   ├── fastapi_app.py           # Main FastAPI app & routes
│   ├── auth.py                  # Authentication & sessions
│   ├── shared_state.py          # Global state & shared data
│   ├── sessions.json            # Active user sessions
│   ├── users.json               # User accounts
│   ├── admins.json              # Admin permissions
│   │
│   ├── api/                     # API route modules
│   │   ├── alert_module/        # Alert management
│   │   ├── billing/             # Billing & payments
│   │   ├── notification/        # Notifications
│   │   ├── report_builder/      # Report generation
│   │   ├── photoview/           # Image viewing
│   │   ├── service/             # Service management
│   │   ├── store/               # Product store
│   │   ├── support/             # Support tickets
│   │   ├── ai/                  # AI learning service
│   │   ├── line/                # LINE bot integration
│   │   ├── email/               # Email service
│   │   ├── persistence/         # Database layer
│   │   └── ...
│   │
│   ├── read_modbus/             # Modbus device polling
│   │   ├── modbus_poller_final.py  # Connection handler
│   │   └── realtime_logger.py      # Data logging
│   │
│   ├── integrations/            # External service integrations
│   │   ├── line_bot/            # LINE messaging bot
│   │   └── ...
│   │
│   └── device_templates/        # Device configuration templates
│
├── admin-panel/                 # Admin React UI
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── vite.config.js
│
├── data/                        # System/configuration data
├── projects/                    # Project storage
├── manager/                     # Device manager state
├── modbus_data/                 # Modbus raw data
├── resources/                   # Static assets
│
├── main.py                      # Entry point (starts server)
├── requirements.txt             # Python dependencies
├── .env                         # Configuration file
└── README.md                    # This file
```

## API Documentation

### Authentication

**Login** - Get session token:
```bash
POST /api/login
Content-Type: application/json

{
  "username": "user@email.com",
  "password": "password"
}
```

**Response**:
```json
{
  "token": "session_token_here",
  "user": {
    "id": "user_id",
    "email": "user@email.com",
    "is_admin": false
  }
}
```

Use token in subsequent requests via `Authorization` header or `session` cookie.

### Key Endpoints

**Devices & Projects**
- `GET /api/devices` - List all devices
- `GET /api/devices/{id}` - Device details
- `POST /api/devices` - Create device
- `GET /api/projects` - List projects
- `POST /api/projects` - Create project

**Real-time Data**
- `GET /api/readings/{device_id}` - Latest readings
- `WebSocket /ws/readings` - Live data stream

**Alerts**
- `GET /api/alerts` - List alerts
- `POST /api/alerts` - Create alert rule
- `PUT /api/alerts/{id}` - Update alert

**Reports**
- `GET /api/reports` - List reports
- `POST /api/reports/generate` - Generate new report
- `GET /api/reports/{id}/download` - Download report

For full documentation, access:
**http://localhost:5000/api/docs** (Swagger UI)
**http://localhost:5000/api/redoc** (ReDoc)

## Configuration

### .env Variables

```env
# Server
SERVER_HOST=0.0.0.0  # Listen on all interfaces
SERVER_PORT=5000     # API port

# Optional: Database (if using external DB instead of JSON files)
# DATABASE_URL=sqlite:///./test.db

# Optional: Email service
# SMTP_SERVER=smtp.gmail.com
# SMTP_PORT=587
# SMTP_USERNAME=your_email@gmail.com
# SMTP_PASSWORD=your_password

# Optional: LINE Bot integration
# LINE_CHANNEL_ID=your_channel_id
# LINE_CHANNEL_SECRET=your_channel_secret
```

## Device Integration

### Modbus Devices

The server automatically polls Modbus TCP devices configured in projects:

1. Configure device IP, Port, Unit ID in project
2. Device templates in `app/device_templates/`
3. Real-time data stored in `modbus_data/`
4. Automatic retry on connection failure

### Supported Devices

- Energy Meters (Modbus TCP)
- Power Analyzers
- Environmental Sensors
- Custom devices (via templates)

## Admin Panel

Admin-only features accessible at:
- **URL**: `http://localhost:5000/` or `http://localhost:5000/admin`
- **Source**: `admin-panel/` folder
- **Features**:
  - User management
  - Project configuration
  - Device management
  - Alert rules
  - Report generation
  - System monitoring

## Data Storage

Data is stored locally in folder structure:

```
projects/
├── {project_id}/
│   ├── devices.json
│   ├── config.json
│   └── data/
│       └── {device_id}/
│           └── readings.json

data/
├── event_rules.json
├── user_preferences.json
└── system_logs/
```

For migration to database (future):
- Current JSON structure can be migrated to SQLite
- Persistence layer in `app/api/persistence/`

## Deployment

### Local Development

```bash
python main.py
```

### Production

1. Install production server:
   ```bash
   pip install gunicorn
   ```

2. Run with Gunicorn:
   ```bash
   gunicorn -w 4 -b 0.0.0.0:5000 app.fastapi_app:app
   ```

3. Use reverse proxy (Nginx):
   ```nginx
   server {
     listen 80;
     location / {
       proxy_pass http://127.0.0.1:5000;
     }
   }
   ```

## Troubleshooting

**Port 5000 already in use:**
```bash
# Find process using port
netstat -ano | findstr :5000

# Kill process
taskkill /PID <PID> /F

# Or use different port
SERVER_PORT=8000 python main.py
```

**Import errors:**
```bash
# Verify all packages installed
pip install -r requirements.txt --upgrade

# Check Python version (3.8+)
python --version
```

**Database/Files issues:**
- Clear old sessions: `rm app/sessions.json && echo '{}' > app/sessions.json`
- Reset admin: `rm app/admins.json`
- Data location: Check `app/shared_state.py` for ROOT path

## Performance Tips

1. **Modbus polling rate**: Adjust in project config (default: every 5s)
2. **Data retention**: Implement archival in `modbus_data/` cleanup
3. **Database**: Migrate to SQLite for larger deployments
4. **Caching**: Enable response caching for frequently accessed endpoints
5. **Load balancing**: Run multiple instances behind Nginx

## Security

- ✅ Email/password authentication
- ✅ Session-based access control
- ✅ Project-level permissions
- ⚠️ TODO: HTTPS/TLS for production
- ⚠️ TODO: API rate limiting
- ⚠️ TODO: Role-based access control (RBAC)

## Support & Maintenance

- Check logs: `app/logs/`
- System events: `data/system_logs.json`
- Error logs: Check console output or setup log rotation

## License

EnergyLink Server - Proprietary
