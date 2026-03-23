# EnergyLink Mobile - User Client Application

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure API Endpoint

Create or edit `.env`:

```env
VITE_API_URL=http://localhost:5000
```

For network access (mobile device or remote server):
```env
VITE_API_URL=http://192.168.1.100:5000  # Your server IP
```

### 3. Start Development Server

```bash
npm run dev
```

App runs on: **http://localhost:5174**

## Project Structure

```
energylink-mobile/
├── src/
│   ├── main.jsx                 # React entry point
│   ├── LoginPage.jsx            # Login screen
│   ├── index.css                # Global styles
│   ├── styles/                  # CSS modules
│   │   ├── home.css
│   │   ├── dashboard.css
│   │   └── ...
│   │
│   ├── components/              # React components
│   │   ├── Navbar.jsx
│   │   ├── DeviceCard.jsx
│   │   ├── AlertPanel.jsx
│   │   ├── Charts/
│   │   └── ...
│   │
│   ├── context/                 # React Context state management
│   │   ├── AuthContext.jsx      # Authentication state
│   │   ├── DataContext.jsx      # Shared data context
│   │   └── ...
│   │
│   ├── hooks/                   # Custom React hooks
│   │   ├── useAuth.js
│   │   ├── useAPI.js
│   │   └── ...
│   │
│   ├── pages/                   # Page components
│   │   ├── HomePage.jsx
│   │   ├── Dashboard.jsx
│   │   ├── DeviceDetail.jsx
│   │   ├── AlertsPage.jsx
│   │   └── ...
│   │
│   ├── services/                # API client services
│   │   ├── api.js               # Main API client
│   │   ├── authService.js       # Auth API calls
│   │   ├── deviceService.js     # Device API calls
│   │   └── ...
│   │
│   ├── mobile/                  # Mobile-specific code
│   │   ├── CapacitorConfig.js
│   │   └── nativePlugins.js
│   │
│   └── utils/                   # Utility functions
│       ├── formatters.js
│       ├── validators.js
│       └── ...
│
├── public/                      # Static assets
│   ├── image/                   (Images & icons)
│   └── manifest.json            (PWA manifest)
│
├── android/                     # Capacitor Android build
│   └── app/src/main/...        (Android native code)
│
├── index.html                   # HTML entry point
├── vite.config.js               # Vite configuration
├── tailwind.config.js           # Tailwind CSS configuration
├── postcss.config.js            # PostCSS configuration
├── package.json                 # Dependencies & scripts
├── .env                         # Environment configuration
└── README.md                    # This file
```

## Available Scripts

### Development

```bash
npm run dev                      # Start dev server (port 5174)
npm run dev -- --port 5000      # Use different port
```

### Building

```bash
npm run build                    # Build for Capacitor (mobile + web)
npm run build:web               # Web-only build
```

### Capacitor Mobile

```bash
npm run cap:sync                # Sync web builds to native projects
npm run cap:open android        # Open Android Studio
npm run cap:build               # Build web + sync for mobile
```

### Preview

```bash
npm run preview                 # Preview production build locally
```

## Configuration

### .env File

```env
# API Configuration
VITE_API_URL=http://localhost:5000  # Backend server URL
VITE_API_TIMEOUT=30000              # Request timeout (ms)

# App Settings
VITE_APP_NAME=EnergyLink
VITE_APP_VERSION=1.0.0

# Feature Flags
VITE_ENABLE_ADVANCED_CHARTS=true
VITE_ENABLE_OFFLINE_MODE=true
```

### Build Modes

```bash
# Development (default)
npm run dev

# Production build
npm run build

# Web-specific (no Capacitor)
npm run build:web
```

## API Communication

### Base Configuration

```javascript
// services/api.js
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

// All API calls made to {API_BASE}/api/*
```

### Authentication

1. **Login**: Send credentials to `POST /api/login`
2. **Session token**: Stored in browser (localStorage or cookie)
3. **Auto-logout**: Session expires after inactivity

### Example API Call

```javascript
import { useAPI } from './hooks/useAPI';

function DeviceList() {
  const { data: devices, loading, error } = useAPI('/api/devices');
  
  if (loading) return <div>Loading...</div>;
  if (error) return <div>Error: {error}</div>;
  
  return (
    <ul>
      {devices.map(d => <li key={d.id}>{d.name}</li>)}
    </ul>
  );
}
```

## Key Features

### Authentication
- Email/password login
- Session-based access
- Auto-logout on timeout
- Remember me option

### Dashboard
- Real-time device readings
- Energy consumption charts
- Project/device overview
- Alert summaries

### Device Management
- View device details
- Historical data (charts)
- Configure device settings
- Manual device commands

### Alerts & Notifications
- Create alert rules
- Receive alert notifications
- Alert history
- Alert management

### Reports
- Generate energy reports
- Download PDF/Excel
- Custom date ranges
- Billing reports

## Mobile Build (Android)

### Prerequisites
- Node.js 16+
- Java JDK 11+
- Android SDK
- Android Studio (recommended)

### Build Steps

```bash
# 1. Install dependencies
npm install

# 2. Build web assets
npm run build

# 3. Sync to Android project
npm run cap:sync

# 4. Open Android Studio
npm run cap:open android

# 5. In Android Studio: Build > Make Project
```

### APK Installation

```bash
# Build APK
cd android
./gradlew assembleRelease

# Install on device
adb install platforms/android/app/build/outputs/apk/release/app-release-unsigned.apk
```

## Styling

### Tailwind CSS

All styling uses Tailwind CSS classes:

```jsx
<div className="p-4 bg-blue-500 text-white rounded-lg">
  Styled with Tailwind
</div>
```

### Custom CSS

Component-specific styles in `src/styles/`:

```css
/* src/styles/components.css */
.device-card {
  border: 1px solid #ddd;
  border-radius: 8px;
  padding: 16px;
}
```

## Charts & Visualization

### Technologies

- **Chart.js** - Line/bar/pie charts
- **Recharts** - Advanced react charts
- **chartjs-adapter-date-fns** - Date formatting for charts

### Example

```jsx
import { LineChart, Line, XAxis, YAxis } from 'recharts';

<LineChart data={data}>
  <XAxis dataKey="time" />
  <YAxis />
  <Line type="monotone" dataKey="power" stroke="#8884d8" />
</LineChart>
```

## State Management

### Context API (Current)

- `AuthContext` - User authentication state
- `DataContext` - Shared application data
- Custom hooks for easy access

### Usage

```javascript
import { useAuth } from '../hooks/useAuth';

function Component() {
  const { user, login, logout } = useAuth();
  // ...
}
```

### Future: Redux Migration

Consider migrating to Redux for larger app state.

## Performance Optimization

1. **Code Splitting**: Routes lazy-loaded with React.lazy()
2. **Image Optimization**: Responsive images in public/image/
3. **Memoization**: useMemo/useCallback for expensive operations
4. **Bundle Size**: Tree-shaking unused code

### Check Bundle Size

```bash
npm run build
# Check dist/ folder size
```

## Offline Mode (PWA)

The app is configured as a Progressive Web App:

```json
// public/manifest.json
{
  "name": "EnergyLink",
  "short_name": "EnergyLink",
  "start_url": "/",
  "scope": "/",
  "display": "standalone",
  "orientation": "portrait"
}
```

**Features**:
- Works offline for cached pages
- Install as standalone app
- Background sync (future)

## Troubleshooting

### DevServer won't start

```bash
# Check if port is in use
netstat -ano | findstr :5174

# Use different port
npm run dev -- --port 3000
```

### API connection errors

1. Verify `.env` has correct `VITE_API_URL`
2. Ensure backend server is running: `http://localhost:5000`
3. Check CORS headers from backend
4. Network isolation? Use device IP instead of localhost

### Build errors

```bash
# Clear cache
rm -rf node_modules package-lock.json
npm install

# Clear Vite cache
rm -rf dist .vite
npm run build
```

### Mobile app won't load

1. Verify Capacitor sync: `npm run cap:sync`
2. Clean Android build: `cd android && ./gradlew clean`
3. Check device logs: `adb logcat`

## Browser Support

- Chrome 90+
- Firefox 88+
- Safari 14+
- Android 6+

## Security

- ✅ Secure API communication (HTTPS ready)
- ✅ Session-based authentication
- ✅ Input validation
- ⚠️ TODO: Certificate pinning for mobile
- ⚠️ TODO: Local data encryption
- ⚠️ TODO: Security testing

## Performance Metrics

- **Initial Load**: < 3s
- **API Response**: < 1s
- **TTI (Time to Interactive)**: < 4s
- **Bundle Size**: ~200KB (gzipped)

Monitor with:
```bash
npm run build
# Check dist build size and load metrics
```

## Deployment

### Web (Static Hosting)

```bash
npm run build
# Deploy dist/ folder to:
# - Netlify
# - Vercel
# - GitHub Pages
# - AWS S3 + CloudFront
# - Azure Static Web Apps
```

### Mobile (App Stores)

1. Build signed APK for Android
2. Submit to Google Play Store
3. Configure auto-updates (via Capacitor)

## Support & Maintenance

- Bug reports: Check console (F12 Developer Tools)
- Logs: Browser console and Network tab
- Performance: Chrome DevTools Lighthouse

## License

EnergyLink Mobile - Proprietary
