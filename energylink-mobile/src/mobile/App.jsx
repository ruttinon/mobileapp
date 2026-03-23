import React from 'react';
import { useApp } from '../context/AppContext';

import MobileLayout from './components/Layout/MobileLayout';
import MobileDashboard from './components/Dashboard/MobileDashboard';
import MobileBilling from './components/Modules/Billing/MobileBilling';
import MobileMonitor from './components/Monitor/MobileMonitor';
import MobileTrends from './components/Modules/Trends/MobileTrends';
import MobileAlarms from './components/Modules/Alarms/MobileAlarms';
import MobileMenu from './components/Layout/MobileMenu';
import MobileConsumption from './components/Modules/Consumption/MobileConsumption';
import MobilePhotoView from './components/Modules/PhotoView/MobilePhotoView';
import MobileAdminDashboard from './components/Admin/MobileAdminDashboard';
import MobileSupport from './components/Modules/Support/MobileSupport';
import MobileProfileSettings from './components/Modules/Profile/MobileProfileSettings';
import MobileServiceCenter from './components/Modules/Service/MobileServiceCenter';
import MobilePayment from './components/Modules/Payment/MobilePayment';
import MobileCostAnalysis from './components/Modules/CostAnalysis/MobileCostAnalysis';
const ReportsPlaceholder = () => (
  <div className="flex flex-col items-center justify-center h-full gap-3 text-slate-400 font-rajdhani">
    <div className="text-[13px] font-bold uppercase tracking-widest">Analytics & Reports</div>
    <div className="text-xs text-slate-400">ไม่พร้อมใช้งานบนเวอร์ชันเว็บสำหรับทดสอบ</div>
  </div>
);

// Global app styles — hides all scrollbars, safe-area insets, range slider styling
import './mobile-app.css';

/* ─────────────────────────────────────────────
   Panel → Component map  (easy to extend)
───────────────────────────────────────────── */
const PANELS = {
    dashboard:   MobileDashboard,
    monitor:     MobileMonitor,
    trends:      MobileTrends,
    alarms:      MobileAlarms,
    consumption: MobileConsumption,
    billing:     MobileBilling,
    costanalysis:MobileCostAnalysis,
    reports:     ReportsPlaceholder,
    photoview:   MobilePhotoView,
    support:     MobileSupport,
    profile:     MobileProfileSettings,
    payment:     MobilePayment,
    service:     MobileServiceCenter,
};

const PowerStudioPlaceholder = () => (
    <div className="flex flex-col items-center justify-center h-full gap-3 text-slate-400 font-rajdhani">
        <div className="text-[13px] font-bold uppercase tracking-widest">Power Studio</div>
        <div className="text-xs text-slate-400">ไม่พร้อมใช้งานบนมือถือ</div>
    </div>
);

const App = () => {
    const { activePanel, isAdminMode, setActivePanel, user } = useApp();

    // Directly check sessionStorage to avoid race conditions on initial load.
    const sessionRole = sessionStorage.getItem('role');
    
    // Admin role strictly uses the Admin Dashboard
    if (sessionRole === 'admin') {
        return <MobileAdminDashboard />;
    }

    // Resolve active component for normal user
    const PanelComponent = activePanel === 'menu'
        ? () => <MobileMenu onNavigate={setActivePanel} />
        : activePanel === 'powerstudio'
            ? PowerStudioPlaceholder
            : PANELS[activePanel] || MobileDashboard;

    return (
        <MobileLayout>
            <PanelComponent />
        </MobileLayout>
    );
};

export default App;
