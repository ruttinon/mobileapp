import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import App from './mobile/App.jsx'
import LoginPage from './LoginPage.jsx'
import { AppProvider } from './context/AppContext'
import { ControlProvider } from './context/ControlContext'
import { DialogProvider } from './context/DialogContext'
import './index.css'

// User-facing styles
import './styles/user/dashboard/base-module.css'
import './styles/user/dashboard/energy-module.css'
import './styles/user/dashboard/overview-module.css'
import './styles/user/dashboard/power-module.css'
import './styles/user/dashboard/quality-module.css'
import './styles/user/dashboard/responsive-fixes.css'
import './styles/user/dashboard/summary-module.css'
import './styles/user/dashboard/ui-module.css'
import './styles/user/consumption/consumption.css'
import './styles/user/traebds/trend.css'
import './styles/user/photoview/photoview_user.css'
import './styles/user/alarms/User Alert.css'

// Recreate the project context on entry so polling starts after login.
function SessionProvider({ children }) {
    const { pathname } = useLocation()
    return <AppProvider key={pathname.startsWith('/app') ? 'session' : 'public'}>{children}</AppProvider>
}

ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
            <SessionProvider>
                <ControlProvider>
                    <DialogProvider>
                        <Routes>
                            <Route path="/login" element={<LoginPage />} />
                            <Route path="/app/*" element={<App />} />
                            <Route path="/" element={<Navigate to="/login" replace />} />
                        </Routes>
                    </DialogProvider>
                </ControlProvider>
            </SessionProvider>
        </BrowserRouter>
    </React.StrictMode>,
)