import React, { useEffect, useState } from 'react';
import { useApp } from '../../../context/AppContext';
import { useWow } from '../../wow/wow';
import BottomNav from './BottomNav';
import { Bell, User, Zap, X, CheckCheck } from 'lucide-react';
import api from 'services/api';

const PANEL_TITLES = {
    dashboard: 'app_title', monitor: 'live_monitor', billing: 'billing',
    trends: 'trends', alarms: 'notifications', menu: 'menu',
    consumption: 'energy_consumption', costanalysis: 'cost_analysis',
    reports: 'analytics_reports', support: 'support_ticket',
    profile: 'profile_settings', payment: 'payment', service: 'service',
};

const HIDE_HEADER_PANELS = new Set([
    'dashboard', 'monitor', 'billing', 'trends', 'alarms', 
    'consumption', 'costanalysis', 'support', 'profile', 
    'payment', 'service', 'powerstudio'
]);

const MobileLayout = ({ children }) => {
    const { activePanel, setActivePanel, selectedProject, t } = useApp();
    const mainRef = React.useRef(null);
    useWow(mainRef, activePanel);
    const [showNoti, setShowNoti] = useState(false);
    const [activeAlerts, setActiveAlerts] = useState([]);
    const [notifications, setNotifications] = useState([]);
    const [loadingAlerts, setLoadingAlerts] = useState(false);
    const [isLandscape, setIsLandscape] = useState(window.innerHeight < window.innerWidth);

    useEffect(() => {
        const handle = () => setIsLandscape(window.innerHeight < window.innerWidth);
        window.addEventListener('orientationchange', handle);
        window.addEventListener('resize', handle);
        return () => { window.removeEventListener('orientationchange', handle); window.removeEventListener('resize', handle); };
    }, []);

    const loadActiveAlerts = async () => {
        if (!selectedProject) return;
        setLoadingAlerts(true);
        try {
            const res = await api.alerts.getActive(selectedProject);
            setActiveAlerts(res.data);
        } catch {
            setActiveAlerts([]);
        } finally {
            setLoadingAlerts(false);
        }
    };

    useEffect(() => {
        const load = async () => {
            await loadActiveAlerts();
            try {
                const res = await api.notifications.list(selectedProject);
                setNotifications((res && res.items) || []);
            } catch { setNotifications([]); }
        };
        load();
    }, [selectedProject]);

    const handleMarkAllRead = async () => {
        try {
            await api.notifications.markAllRead(selectedProject);
            const res = await api.notifications.list(selectedProject);
            setNotifications((res && res.items) || []);
        } catch {}
    };

    const allItems = [
        ...(notifications || []),
        ...(activeAlerts || []).map(a => ({
            isAlert: true, title: a.title || 'Alert',
            message: a.desc || a.message || '', time: a.time || '',
            type: a.type || 'warning', device_id: a.device_id, severity: a.severity
        }))
    ];

    const isTablet = window.innerWidth >= 768;
    const isDesktopSide = isLandscape && isTablet;
    const headerTitle = t(PANEL_TITLES[activePanel] || 'app_title');
    const totalUnread = allItems.filter(i => i.isAlert || !i.read).length;
    const showHeader = !HIDE_HEADER_PANELS.has(activePanel);

    return (
        <div className={`flex ${isDesktopSide ? 'flex-row' : 'flex-col'} h-[100dvh] bg-[#F8F6F1] text-slate-800 font-rajdhani relative overflow-hidden`}>

            {/* BG */}
            <div className="fixed inset-0 z-0 pointer-events-none">
                <div className="absolute -top-40 -left-40 w-[600px] h-[600px] rounded-full bg-amber-100/40 blur-[120px]" />
                <div className="absolute -bottom-40 -right-40 w-[500px] h-[500px] rounded-full bg-orange-100/30 blur-[100px]" />
                <div className="absolute inset-0" style={{backgroundImage:'radial-gradient(circle,#d4a90418 1px,transparent 1px)',backgroundSize:'28px 28px'}} />
            </div>

            {/* HEADER */}
            {showHeader && (
            <header
                className={`flex-none z-40 bg-white/80 backdrop-blur-2xl flex items-center justify-between
                    ${isDesktopSide
                        ? 'sticky left-0 top-0 w-64 h-screen flex-col px-5 py-8 border-r border-amber-100/70'
                        : 'sticky top-0 h-16 flex-row px-4 border-b border-amber-100/70'
                    }`}
                style={{boxShadow: isDesktopSide ? '4px 0 20px -6px rgba(180,130,0,0.07)' : '0 2px 20px -6px rgba(180,130,0,0.07)'}}>

                <div className={`flex ${isDesktopSide ? 'flex-col gap-8 w-full flex-1' : 'items-center gap-3'}`}>
                    <div className="flex items-center gap-3">
                        <div className="relative w-9 h-9 flex-shrink-0">
                            <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-amber-400 to-yellow-600 shadow-md shadow-amber-300/30" />
                            <div className="absolute inset-[2.5px] rounded-[9px] bg-white/20 flex items-center justify-center">
                                <Zap size={15} className="text-white fill-white" strokeWidth={2.5} />
                            </div>
                        </div>
                        <div>
                            <div className={`font-black tracking-tight text-slate-900 leading-none font-orbitron ${isDesktopSide ? 'text-lg' : 'text-[15px]'}`}>
                                {headerTitle}
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                <span className="text-[9px] text-amber-600/70 font-black uppercase tracking-[0.25em]">Premium SCADA</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div className={`flex items-center gap-2 ${isDesktopSide ? 'mt-auto w-full pt-5 border-t border-amber-100/50' : ''}`}>
                    <button
                        onClick={() => { setShowNoti(v => !v); loadActiveAlerts(); }}
                        className="relative w-9 h-9 rounded-xl bg-white border border-amber-100 flex items-center justify-center hover:bg-amber-50 transition-all active:scale-90 shadow-sm">
                        <Bell size={15} className="text-slate-500" strokeWidth={2} />
                        {totalUnread > 0 && (
                            <span className="absolute -top-1 -right-1 min-w-[16px] h-4 rounded-full bg-red-500 text-white text-[9px] font-black flex items-center justify-center px-0.5 ring-2 ring-white">
                                {totalUnread > 9 ? '9+' : totalUnread}
                            </span>
                        )}
                    </button>
                    <button
                        onClick={() => setActivePanel('menu')}
                        className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-50 to-white border border-amber-100 flex items-center justify-center hover:border-amber-300 transition-all active:scale-90 shadow-sm">
                        <User size={15} className="text-amber-600" strokeWidth={2} />
                    </button>
                </div>
            </header>
            )}

            {/* MAIN — children own their overflow */}
            <main ref={mainRef} data-panel={activePanel} className="wowMobile relative z-10 flex-1 min-h-0 overflow-hidden flex flex-col">
                <React.Fragment key={activePanel}>{children}</React.Fragment>
            </main>

            {/* NOTIFICATION DRAWER */}
            {showNoti && (
                <div className="fixed inset-0 z-50 flex items-end">
                    <div className="absolute inset-0 bg-slate-900/20 backdrop-blur-[3px]" onClick={() => setShowNoti(false)} />
                    <div className="relative w-full bg-white rounded-t-3xl shadow-2xl overflow-hidden" style={{maxHeight:'75vh'}}>
                        <div className="flex justify-center pt-3 pb-1">
                            <div className="w-10 h-1 rounded-full bg-slate-200" />
                        </div>
                        <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center">
                                    <Bell size={14} className="text-amber-600" />
                                </div>
                                <div>
                                    <div className="text-[14px] font-black text-slate-800">{t('notifications')}</div>
                                    <div className="text-[10px] text-slate-400">{allItems.length} items</div>
                                </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                                {api.notifications.markAllRead && <button onClick={handleMarkAllRead} className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[10px] font-black text-amber-700 bg-amber-50 border border-amber-100 active:scale-95">
                                    <CheckCheck size={11} /> All read
                                </button>}
                                <button onClick={() => setShowNoti(false)} className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center active:scale-95">
                                    <X size={14} className="text-slate-500" />
                                </button>
                            </div>
                        </div>
                        <div className="overflow-y-auto" style={{maxHeight:'calc(75vh - 80px)'}}>
                            {loadingAlerts ? (
                                <div className="flex justify-center py-12">
                                    <div className="w-6 h-6 rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
                                </div>
                            ) : allItems.length === 0 ? (
                                <div className="flex flex-col items-center py-16 gap-3 text-slate-400">
                                    <Bell size={32} strokeWidth={1} className="opacity-30" />
                                    <div className="text-sm">{t('no_notifications')}</div>
                                </div>
                            ) : (
                                <div className="p-3 space-y-2 pb-6">
                                    {allItems.map((al, idx) => (
                                        <div key={idx} className={`p-3.5 rounded-2xl border ${al.isAlert ? 'bg-red-50 border-red-100' : al.read ? 'bg-slate-50 border-slate-100' : 'bg-white border-amber-100 shadow-sm'}`}>
                                            <div className="flex items-start justify-between gap-2 mb-1">
                                                <div className={`text-[13px] font-black ${al.isAlert ? 'text-red-700' : al.read ? 'text-slate-400' : 'text-slate-800'}`}>{al.title || 'Alert'}</div>
                                                <span className="text-[10px] text-slate-400 whitespace-nowrap">{al.time || ''}</span>
                                            </div>
                                            {(al.message || al.desc) && <div className="text-[12px] text-slate-500">{al.message || al.desc}</div>}
                                            <div className="mt-1.5 flex gap-1.5">
                                                {al.isAlert && al.severity && <span className="px-2 py-0.5 rounded-lg text-[9px] font-black bg-red-100 text-red-600">{al.severity}</span>}
                                                {!al.isAlert && <span className={`px-2 py-0.5 rounded-lg text-[9px] font-black ${al.type === 'success' ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-500'}`}>{al.type || 'info'}</span>}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            <BottomNav />
        </div>
    );
};

export default MobileLayout;