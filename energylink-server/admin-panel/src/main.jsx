import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AppProvider } from './context/AppContext'
import { ControlProvider } from './context/ControlContext'
import { DialogProvider } from './context/DialogContext'
import DesktopApp from './App.jsx'
import Login from './Login.jsx'
import './index.css'

// Import all admin styles
import './styles/admin/admincss/control_room.css'
import './styles/admin/admincss/admin_overview.css'
import './styles/admin/admincss/edit.css'
import './styles/admin/billing/billing_admin.css'
import './styles/admin/photoview_admin/photoview_admin.css'
import './styles/admin/report_admin/report_admin.css'

const AdminRoot = () => {
    return (
        <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/*" element={<DesktopApp />} />
            <Route path="/" element={<Navigate to="/login" replace />} />
        </Routes>
    )
}

const rootElement = document.getElementById('root');
if (!window.__react_root) {
    window.__react_root = ReactDOM.createRoot(rootElement);
}

window.__react_root.render(
    <React.StrictMode>
        <BrowserRouter>
            <AppProvider>
                <ControlProvider>
                    <DialogProvider>
                        <AdminRoot />
                    </DialogProvider>
                </ControlProvider>
            </AppProvider>
        </BrowserRouter>
    </React.StrictMode>
);
