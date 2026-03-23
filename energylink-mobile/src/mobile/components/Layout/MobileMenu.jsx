import React from 'react';
import { useApp } from '../../../context/AppContext';
import {
    User, LogOut, ChevronRight,
    Zap, Database, FileText, Shield, CreditCard, Bell, QrCode, Wrench, TrendingUp
} from 'lucide-react';

const MobileMenu = ({ onNavigate }) => {
    const { user, logout, t, sessionStart, sessionId, projectName, setIsAdminMode } = useApp();

    const formatDuration = (start) => {
        const diff = Math.max(0, Date.now() - (start || Date.now()));
        const h = Math.floor(diff / 3600000);
        const m = Math.floor((diff % 3600000) / 60000);
        return `${h}h ${String(m).padStart(2, '0')}m`;
    };

    const menuSections = [
        {
            section_key: 'core_modules',
            items: [
                { id: 'consumption', label_key: 'energy_consumption', icon: Zap, color: 'text-amber-600', bg: 'bg-amber-50 border-amber-100' },
                { id: 'costanalysis', label_key: 'cost_analysis', icon: TrendingUp, color: 'text-blue-600', bg: 'bg-blue-50 border-blue-100' },
                { id: 'reports', label_key: 'analytics_reports', icon: FileText, color: 'text-violet-600', bg: 'bg-violet-50 border-violet-100' },
                { id: 'powerstudio', label_key: 'power_studio', icon: Database, color: 'text-emerald-600', bg: 'bg-emerald-50 border-emerald-100' },
                { id: 'payment', label_key: 'payment', icon: QrCode, color: 'text-sky-600', bg: 'bg-sky-50 border-sky-100' },
                { id: 'service', label_key: 'service', icon: Wrench, color: 'text-slate-600', bg: 'bg-slate-50 border-slate-200' },
            ]
        },
        {
            section_key: 'system_settings',
            items: [
                { id: 'profile', label_key: 'profile_settings', icon: User, color: 'text-amber-600', bg: 'bg-amber-50 border-amber-100' },
                { id: 'billing', label_key: 'billing_and_payments', icon: CreditCard, color: 'text-green-600', bg: 'bg-green-50 border-green-100' },
                { id: 'support', label_key: 'support_ticket', icon: Shield, color: 'text-slate-600', bg: 'bg-slate-50 border-slate-200' },
                { id: 'alarms', label_key: 'notifications', icon: Bell, color: 'text-red-500', bg: 'bg-red-50 border-red-100' },
            ]
        }
    ];

    return (
        <div className="flex flex-col w-full h-full px-4 pt-4 pb-36 gap-5 overflow-y-auto font-rajdhani">

            {/* ═══ PROFILE CARD ═══ */}
            <div
                onClick={() => onNavigate && onNavigate('profile')}
                className="relative bg-white border border-amber-100 rounded-3xl p-5 cursor-pointer active:scale-[0.98] transition-all duration-200 overflow-hidden"
                style={{boxShadow: '0 4px 20px -6px rgba(180,130,0,0.12)'}}>

                {/* Gold accent top bar */}
                <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-amber-400 to-transparent" />

                {/* Decorative BG */}
                <div className="absolute -top-8 -right-8 w-32 h-32 rounded-full bg-amber-50/80 blur-2xl pointer-events-none" />

                <div className="flex items-center gap-4 relative">
                    {/* Avatar */}
                    <div className="relative flex-shrink-0">
                        <div className="w-[60px] h-[60px] rounded-2xl bg-gradient-to-br from-amber-100 to-yellow-50 border-2 border-amber-200/60 flex items-center justify-center overflow-hidden shadow-md shadow-amber-100">
                            {user?.avatar
                                ? <img src={user.avatar} alt="Profile" className="w-full h-full object-cover" />
                                : <User size={28} className="text-amber-600" />
                            }
                        </div>
                        <div className="absolute -bottom-1 -right-1 w-4.5 h-4.5 bg-emerald-500 border-2 border-white rounded-full w-[18px] h-[18px]" />
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                        <div className="text-[17px] font-black text-slate-900 tracking-tight leading-tight truncate">
                            {user?.display_name || user?.username || 'User'}
                        </div>
                        <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                            <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-gradient-to-r from-amber-400 to-yellow-500 text-white uppercase tracking-wide shadow-sm shadow-amber-300/30">
                                {user?.role || 'User'}
                            </span>
                            {projectName && (
                                <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-slate-100 text-slate-500 border border-slate-200 uppercase truncate max-w-[110px]">
                                    {projectName}
                                </span>
                            )}
                        </div>
                    </div>

                    <ChevronRight size={18} className="text-slate-300 flex-shrink-0" />
                </div>

                {/* Stats Row */}
                <div className="mt-4 grid grid-cols-3 divide-x divide-slate-100 bg-slate-50/80 rounded-2xl border border-slate-100 overflow-hidden">
                    {[
                        { label: t('session_label'), value: formatDuration(sessionStart) },
                        { label: t('status_label'), value: user ? t('active_label') : t('offline_label'), accent: user },
                        { label: t('id_label'), value: `#${sessionId || '—'}` },
                    ].map((stat, i) => (
                        <div key={i} className="flex flex-col items-center py-2.5 px-1">
                            <div className="text-[9px] text-slate-400 uppercase tracking-widest mb-1">{stat.label}</div>
                            <div className={`text-[12px] font-bold font-mono ${stat.accent !== undefined ? (stat.accent ? 'text-emerald-600' : 'text-slate-400') : 'text-slate-700'}`}>
                                {stat.value}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* ═══ MENU SECTIONS ═══ */}

            {menuSections.map((section, idx) => (
                <div key={idx}>
                    <div className="flex items-center gap-2 mb-3 px-1">
                        <div className="h-px flex-1 bg-gradient-to-r from-amber-200/60 to-transparent" />
                        <span className="text-[10px] font-black text-amber-600/70 uppercase tracking-[0.25em]">{t(section.section_key)}</span>
                        <div className="h-px flex-1 bg-gradient-to-l from-amber-200/60 to-transparent" />
                    </div>

                    <div className="space-y-2">
                        {section.items.map(item => {
                            const Icon = item.icon;
                            return (
                                <button
                                    key={item.id}
                                    onClick={() => onNavigate && onNavigate(item.id)}
                                    className="w-full flex items-center gap-3.5 px-4 py-3.5 rounded-2xl bg-white border border-slate-100 hover:border-amber-200 hover:bg-amber-50/30 transition-all duration-200 active:scale-[0.98] group text-left"
                                    style={{boxShadow: '0 1px 4px -1px rgba(0,0,0,0.04)'}}
                                >
                                    <div className={`w-10 h-10 rounded-xl border flex items-center justify-center flex-shrink-0 transition-transform duration-200 group-hover:scale-105 ${item.bg}`}>
                                        <Icon size={18} className={item.color} strokeWidth={2} />
                                    </div>
                                    <span className="flex-1 text-[14px] font-semibold text-slate-700 group-hover:text-slate-900 tracking-wide">
                                        {t(item.label_key)}
                                    </span>
                                    <ChevronRight size={15} className="text-slate-300 group-hover:text-amber-400 group-hover:translate-x-0.5 transition-all duration-200" />
                                </button>
                            );
                        })}
                    </div>
                </div>
            ))}

            {/* ═══ LOGOUT ═══ */}
            <button
                onClick={logout}
                className="flex items-center justify-center gap-2.5 w-full py-3.5 rounded-2xl bg-white border border-red-100 text-red-500 hover:bg-red-50 hover:border-red-200 transition-all duration-200 active:scale-[0.98] group mt-1"
            >
                <LogOut size={16} strokeWidth={2.5} />
                <span className="text-[13px] font-black uppercase tracking-widest">{t('logout')}</span>
            </button>

            {/* Version */}
            <div className="flex justify-center pb-2">
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-slate-100">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-[9px] text-slate-400 font-mono tracking-widest">EL3 MOBILE v3.0.1</span>
                </div>
            </div>
        </div>
    );
};

export default MobileMenu;
