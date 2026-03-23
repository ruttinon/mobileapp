# EnergyLink - Project Architecture

## Overview

EnergyLink is a distributed energy management system consisting of:

1. **energylink-server** - Backend service (FastAPI)
2. **energylink-mobile** - User mobile/web app (React + Vite)
3. **admin-panel** - Admin interface (included in backend, runs separately)

All components communicate via REST API.

## Project Structure

```
energylink3-mobilapp/
├── energylink-server/          ← Backend API + Admin Panel
│   ├── app/                    (FastAPI core logic)
│   ├── admin-panel/            (Admin React interface)
│   ├── projects/               (Project data storage)
│   ├── data/                   (System data)
│   ├── manager/                (Device/project management)
│   ├── modbus_data/            (Modbus protocol data)
│   ├── resources/              (Static assets)
│   ├── main.py                 (Entry point)
│   ├── requirements.txt        (Python dependencies)
│   └── .env                    (Configuration)
│
├── energylink-mobile/          ← User Client (React + Vite)
│   ├── src/                    (React components)
│   ├── public/                 (Static files)
│   ├── android/                (Capacitor Android build)
│   ├── package.json
│   ├── vite.config.js
│   └── .env                    (API endpoint config)
│
└── README-ARCHITECTURE.md      (This file)
```

## Running the Application

### Terminal 1: Start Backend Server

```bash
cd energylink-server
python main.py
```

Server runs on: **http://localhost:5000**

Endpoints:
- API: `http://localhost:5000/api/*`
- Admin UI: `http://localhost:5000/admin` (served separately from admin-panel)

### Terminal 2: Start Mobile App (Dev Mode)

```bash
cd energylink-mobile
npm run dev
```

Mobile app runs on: **http://localhost:5174**

## Configuration

### energylink-server/.env

```env
SERVER_HOST=0.0.0.0
SERVER_PORT=5000
```

### energylink-mobile/.env

```env
VITE_API_URL=http://localhost:5000
```

## API Communication

The mobile app communicates with the backend server via REST API:

```
energylink-mobile  →  HTTP/REST  →  energylink-server:5000
```

Configuration from `energylink-mobile/.env`:
- `VITE_API_URL`: Backend API base URL (default: http://localhost:5000)

## Building for Production

### Backend

```bash
cd energylink-server
python main.py  # Configure .env for production
```

### Frontend (Web Build)

```bash
cd energylink-mobile
npm run build:web
```

Output: `dist/` folder (deployable web app)

### Mobile (Android)

```bash
cd energylink-mobile
npm run cap:build
npm run cap:open android  # Opens Android Studio
```

## Data Storage

- **Projects**: `energylink-server/projects/`
- **System Data**: `energylink-server/data/`
- **Modbus Data**: `energylink-server/modbus_data/`
- **Sessions**: `energylink-server/app/sessions.json`
- **Users**: `energylink-server/app/users.json`

## Admin Panel

The admin panel is served by the backend at:
- **URL**: `http://localhost:5000/` (client redirects to /admin)
- **Location**: `energylink-server/admin-panel/`
- **Build**: Part of backend static files

## Technology Stack

### Backend
- **Framework**: FastAPI (Python)
- **Database Interface**: SQLite/JSON files
- **Protocol Support**: Modbus, MQTT (optional)
- **Async**: Uvicorn ASGI server

### Frontend (Mobile & Admin)
- **Framework**: React 18
- **Build Tool**: Vite
- **Styling**: Tailwind CSS, PostCSS
- **Mobile**: Capacitor (Android native wrapper)
- **Charts**: Chart.js, Recharts

## Troubleshooting

### Server fails to start
- Check if port 5000 is already in use
- Verify Python 3.8+ is installed
- Install requirements: `pip install -r requirements.txt`

### Mobile app can't reach server
- Ensure `.env` has correct `VITE_API_URL`
- Check if server is running on port 5000
- For mobile devices on network, use device's IP instead of localhost

### Port conflicts
- Server: Change `SERVER_PORT` in `.env`
- Mobile: Set port in `npm run dev -- --port XXXX`

## Docker Deployment (Optional)

To run both services in Docker:

```bash
# Backend Dockerfile would contain:
FROM python:3.11-slim
COPY requirements.txt .
RUN pip install -r requirements.txt
CMD ["python", "main.py"]

# Frontend Dockerfile would contain:
FROM node:18 as build
COPY . .
RUN npm install && npm run build

FROM nginx:alpine
COPY --from=build dist /usr/share/nginx/html
```

## License & Usage

This is the EnergyLink energy management platform. All files maintained per original specifications.
