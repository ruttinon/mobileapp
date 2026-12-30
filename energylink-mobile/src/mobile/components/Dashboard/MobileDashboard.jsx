import React, { useMemo, useState, useEffect } from 'react';
import { useApp } from '../../../context/AppContext';
import { getApiBase, api } from 'services/api';
import { authFetch } from '../../../services/authFetch';
import {
    Zap, Activity, TrendingUp, TrendingDown,
    ChevronRight, Wifi, WifiOff, MapPin,
    Wallet, BarChart3, Wrench, Bell, Settings
} from 'lucide-react';
import LoadPatternChart from './LoadPatternChart';

/* ─── Design tokens (Premium White & Gold) ─── */
const G   = '#D4AF37';
const G2  = '#F3E6C3';
const BG  = '#FAFAFA';
const S1  = '#FFFFFF';
const S2  = '#FFFFFF';
const BR  = 'rgba(212,175,55,0.18)';

const baseCard = {
    background: S1,
    border: `1px solid ${BR}`,
    borderRadius: '18px',
    overflow: 'hidden',
    position: 'relative',
};

/* thin gold line on top of every card */
const GoldLine = () => (
    <div style={{
        height: 2,
        background: `linear-gradient(90deg, transparent 0%, ${G} 40%, ${G2} 60%, transparent 100%)`,
    }} />
);

const MobileDashboard = () => {
    const {
        devices = [], readingsByDevice = {}, billingSummary = {},
        deviceStatus = {}, projectName, selectedProject, t, setActivePanel,
    } = useApp();

    const [pendingInvoice, setPendingInvoice] = useState(null);
    const [tariffRate, setTariffRate]         = useState(5.0);
    const [greeting, setGreeting]             = useState('');

    useEffect(() => {
        const h = new Date().getHours();
        setGreeting(h < 12 ? 'Good Morning' : h < 17 ? 'Good Afternoon' : 'Good Evening');
    }, []);

    useEffect(() => {
        const go = async () => {
            if (!selectedProject) return;
            try {
                const cfg = await api.billing.getConfig(selectedProject);
                if (cfg?.price_per_unit) setTariffRate(Number(cfg.price_per_unit));
            } catch {}
            try {
                const API = getApiBase();
                const res = await authFetch(`${API}/billing/invoices?project_id=${selectedProject}`);
                if (res.ok) {
                    const d    = await res.json();
                    const list = Array.isArray(d) ? d : (d.data || []);
                    setPendingInvoice(list.find(i => i.status === 'unpaid') || null);
                }
            } catch {}
        };
        go();
    }, [selectedProject]);

    const stats = useMemo(() => {
        let online = 0, totalPower = 0;
        devices.forEach(d => {
            if (deviceStatus?.[d?.id] === 'online') online++;
            const r    = readingsByDevice[String(d?.id)] || {};
            const pick = (obj, keys) => { for (const k of keys) if (obj[k] != null) return Number(obj[k]); return 0; };
            const pT   = pick(r, ['ActivePower_Total', 'TotalActivePower_kW', 'P_total', 'ActivePower']);
            totalPower += pT || ((Number(r.ActivePower_L1)||0) + (Number(r.ActivePower_L2)||0) + (Number(r.ActivePower_L3)||0));
        });
        return { total: devices.length, online, offline: devices.length - online, totalPower };
    }, [devices, readingsByDevice, deviceStatus]);

    const homeKwh  = billingSummary?.month_units != null ? Number(billingSummary.month_units) : 0;
    const target   = billingSummary?.target_kwh || null;
    const usagePct = target ? Math.min(100, Math.round((homeKwh / target) * 100)) : 0;
    const cmpPct   = billingSummary?.compare_percent || 0;
    const billAmt  = pendingInvoice ? Number(pendingInvoice.amount) : homeKwh * tariffRate;

    const displayName = useMemo(() => {
        try {
            const p = JSON.parse(localStorage.getItem('user_profile_settings') || '{}');
            if (p?.displayName) return p.displayName;
        } catch {}
        return localStorage.getItem('display_name') || 'User';
    }, []);

    /* Arc gauge */
    const R = 36, circ = 2 * Math.PI * R;
    const arc = circ * Math.max(usagePct, 2) / 100;

    const shortcuts = [
        { id: 'monitor',  label: 'Monitor',  icon: Activity,  accent: true  },
        { id: 'billing',  label: 'Billing',  icon: Wallet,    accent: false },
        { id: 'trends',   label: 'Trends',   icon: BarChart3, accent: false },
        { id: 'service',  label: 'Service',  icon: Wrench,    accent: false },
        { id: 'alarms',   label: 'Alerts',   icon: Bell,      accent: false },
        { id: 'profile',  label: 'Settings', icon: Settings,  accent: false },
    ];

    return (
        <div className="flex flex-col h-full min-h-0 overflow-hidden"
            style={{ background: BG, color: '#1A1A1A', fontFamily: "'DM Sans', sans-serif" }}>

            {/* ══════════ HEADER ══════════ */}
            <div className="flex-none px-4 pt-5 pb-4"
                style={{ background: S1, borderBottom: `1px solid ${BR}` }}>
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                        <p className="text-[9px] font-bold uppercase tracking-[0.22em] mb-1"
                            style={{ color: 'rgba(212,175,55,0.7)' }}>{greeting}</p>

                        <h1 className="text-[20px] font-black leading-tight tracking-tight truncate"
                            style={{ color: '#1A1A1A', fontFamily: "'Orbitron', monospace" }}>
                            {t('hello')},&nbsp;<span style={{ color: G }}>{displayName}</span>
                        </h1>

                        <div className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-lg"
                            style={{ background: 'rgba(232,184,75,0.07)', border: `1px solid rgba(232,184,75,0.15)` }}>
                            <MapPin size={9} style={{ color: G }} />
                            <span className="text-[9px] font-black uppercase tracking-wider"
                                style={{ color: 'rgba(232,184,75,0.7)' }}>{projectName || '—'}</span>
                        </div>
                    </div>

                    <div className="flex-none flex flex-col items-end gap-1.5">
                        <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl"
                            style={{ background: 'rgba(52,211,153,0.08)', border: '1px solid rgba(52,211,153,0.2)' }}>
                            <span className="relative flex h-2 w-2">
                                <span className="animate-ping absolute inset-0 rounded-full bg-emerald-400 opacity-50" />
                                <span className="relative rounded-full h-2 w-2 bg-emerald-400" />
                            </span>
                            <span className="text-[10px] font-black tracking-wider text-emerald-400">LIVE</span>
                        </div>
                        <span className="text-[9px] font-mono" style={{ color: 'rgba(26,26,26,0.45)' }}>
                            {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                    </div>
                </div>
            </div>

            {/* ══════════ SCROLLABLE CONTENT ══════════ */}
            <div className="flex-1 min-h-0 overflow-y-auto" style={{ scrollbarWidth: 'none' }}>
                <div className="px-4 pt-4 pb-32 space-y-3">

                    <button type="button" className="wHero" onClick={() => setActivePanel('powerstudio')}>
                        <span><strong>Power Studio · 3D</strong><small>ห้องไฟฟ้าเสมือน · SIMULATION</small></span>
                        <b aria-hidden="true">↗</b>
                    </button>
                    {/* ── STAT PILLS ── */}
                    <div className="grid grid-cols-2 gap-3">
                        {/* Devices */}
                        <div className="referenceCard" style={baseCard}>
                            <GoldLine />
                            <div className="p-4">
                                <p className="text-[8px] font-bold uppercase tracking-[0.22em] mb-2"
                                    style={{ color: 'rgba(26,26,26,0.7)' }}>Devices</p>
                                <div className="flex items-baseline gap-1.5 mb-2">
                                    <span className="text-[24px] font-black leading-none"
                                        style={{ color: '#1A1A1A', fontFamily: "'Orbitron', monospace" }}>
                                        {stats.online}
                                    </span>
                                    <span className="text-sm font-bold" style={{ color: 'rgba(26,26,26,0.5)' }}>
                                        /{stats.total}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2.5">
                                    <span className="flex items-center gap-1">
                                        <Wifi size={8} className="text-emerald-400" />
                                        <span className="text-[9px] font-bold text-emerald-400">{stats.online}</span>
                                    </span>
                                    {stats.offline > 0 && (
                                        <span className="flex items-center gap-1">
                                            <WifiOff size={8} className="text-red-400" />
                                            <span className="text-[9px] font-bold text-red-400">{stats.offline}</span>
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Power */}
                        <div className="referenceCard" style={baseCard}>
                            <div style={{
                                height: 2,
                                background: 'linear-gradient(90deg, transparent, rgba(251,191,36,0.5), transparent)',
                            }} />
                            <div className="p-4">
                                <p className="text-[8px] font-bold uppercase tracking-[0.22em] mb-2"
                                    style={{ color: 'rgba(26,26,26,0.6)' }}>Total Load</p>
                                <div className="flex items-baseline gap-1.5 mb-2">
                                    <span className="text-[24px] font-black leading-none"
                                        style={{ color: '#1A1A1A', fontFamily: "'Orbitron', monospace" }}>
                                        {stats.totalPower.toFixed(1)}
                                    </span>
                                    <span className="text-sm font-bold" style={{ color: G }}>kW</span>
                                </div>
                                <span className="flex items-center gap-1">
                                    <Zap size={8} style={{ color: G }} />
                                    <span className="text-[9px] font-bold uppercase tracking-widest" style={{ color: G }}>
                                        Active
                                    </span>
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* ── ENERGY HERO ── */}
                    <div className="referenceCard" style={baseCard}>
                        <GoldLine />
                        {/* bg glow */}
                        <div className="absolute pointer-events-none" style={{
                            top: -60, right: -60, width: 200, height: 200,
                            borderRadius: '50%',
                            background: `radial-gradient(circle, rgba(232,184,75,0.06) 0%, transparent 70%)`,
                        }} />

                        <div className="p-4 relative">
                            <div className="flex items-center justify-between mb-4">
                                <div>
                                    <p className="text-[8px] font-bold uppercase tracking-[0.22em] mb-0.5"
                                        style={{ color: G }}>This Month</p>
                                    <p className="text-[12px] font-black" style={{ color: '#1A1A1A' }}>
                                        Energy Consumption
                                    </p>
                                </div>
                                <div className="px-2.5 py-1 rounded-lg"
                                    style={{ background: 'rgba(232,184,75,0.08)', border: `1px solid ${BR}` }}>
                                    <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: G }}>
                                        {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                    </span>
                                </div>
                            </div>

                            <div className="flex items-center gap-5">
                                {/* Arc */}
                                <div className="relative flex-shrink-0" style={{ width: 96, height: 96 }}>
                                    <svg width="96" height="96" style={{ transform: 'rotate(-90deg)' }}>
                                        <circle cx="48" cy="48" r={R} fill="none"
                                            stroke="rgba(26,26,26,0.08)" strokeWidth="7" />
                                        <circle cx="48" cy="48" r={R} fill="none"
                                            stroke="url(#ga)" strokeWidth="7" strokeLinecap="round"
                                            strokeDasharray={`${arc} ${circ - arc}`}
                                            style={{ transition: 'stroke-dasharray 1.2s ease' }} />
                                        <defs>
                                            <linearGradient id="ga" x1="0%" y1="0%" x2="100%" y2="0%">
                                                <stop offset="0%" stopColor={G2} />
                                                <stop offset="100%" stopColor="#F4CF6A" />
                                            </linearGradient>
                                        </defs>
                                    </svg>
                                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                                        <span className="text-[18px] font-black leading-none"
                                            style={{ color: '#1A1A1A', fontFamily: "'Orbitron', monospace" }}>
                                            {homeKwh.toFixed(0)}
                                        </span>
                                        <span className="text-[8px] font-black uppercase tracking-widest mt-0.5"
                                            style={{ color: G }}>kWh</span>
                                    </div>
                                </div>

                                {/* Right */}
                                <div className="flex-1 space-y-3">
                                    <div>
                                        <div className="flex justify-between mb-1.5">
                                            <span className="text-[8px] font-bold uppercase tracking-widest"
                                                style={{ color: 'rgba(26,26,26,0.7)' }}>Target</span>
                                            <span className="text-[10px] font-black" style={{ color: '#1A1A1A' }}>
                                                {usagePct}%
                                            </span>
                                        </div>
                                        <div className="h-1.5 rounded-full overflow-hidden"
                                            style={{ background: 'rgba(26,26,26,0.08)' }}>
                                            <div className="h-full rounded-full transition-all duration-1000"
                                                style={{
                                                    width: `${Math.max(usagePct, 2)}%`,
                                                    background: `linear-gradient(90deg, ${G2}, ${G})`,
                                                }} />
                                        </div>
                                        <p className="text-[8px] mt-1" style={{ color: 'rgba(26,26,26,0.55)' }}>
                                            {target ? `${target} kWh max` : 'No target set'}
                                        </p>
                                    </div>

                                    <div className="flex items-center justify-between rounded-xl px-3 py-2.5"
                                        style={{ background: S2, border: '1px solid rgba(212,175,55,0.15)' }}>
                                        <div>
                                            <p className="text-[8px] font-bold uppercase tracking-widest mb-0.5"
                                                style={{ color: 'rgba(26,26,26,0.7)' }}>vs Last Month</p>
                                            <p className="text-[15px] font-black leading-none"
                                                style={{ color: cmpPct <= 0 ? '#34D399' : '#F87171' }}>
                                                {cmpPct > 0 ? '+' : ''}{cmpPct}%
                                            </p>
                                        </div>
                                        <div className="w-8 h-8 rounded-xl flex items-center justify-center"
                                            style={{ background: cmpPct <= 0 ? 'rgba(52,211,153,0.1)' : 'rgba(248,113,113,0.1)' }}>
                                            {cmpPct <= 0
                                                ? <TrendingDown size={14} className="text-emerald-400" />
                                                : <TrendingUp size={14} className="text-red-400" />}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ── BILLING ── */}
                    <div className="referenceCard" style={baseCard}>
                        <div style={{
                            height: 2,
                            background: pendingInvoice
                                ? 'linear-gradient(90deg, transparent, #F87171, transparent)'
                                : `linear-gradient(90deg, transparent, ${G}, transparent)`,
                        }} />
                        <div className="p-4">
                            <div className="flex items-center justify-between mb-4">
                                <div>
                                    <p className="text-[8px] font-bold uppercase tracking-[0.22em]"
                                        style={{ color: 'rgba(26,26,26,0.7)' }}>
                                        {pendingInvoice ? t('unpaid_invoice') : t('current_usage_estimate')}
                                    </p>
                                    {pendingInvoice && (
                                        <p className="text-[9px] font-black text-red-400 animate-pulse mt-0.5">
                                            ⚠ Due Now
                                        </p>
                                    )}
                                </div>
                                <div className="w-9 h-9 rounded-xl flex items-center justify-center"
                                    style={{ background: 'rgba(232,184,75,0.1)', border: `1px solid ${BR}` }}>
                                    <Wallet size={15} style={{ color: G }} />
                                </div>
                            </div>

                            <div className="flex items-baseline gap-1.5 mb-4">
                                <span className="text-[15px] font-black self-start mt-1" style={{ color: G }}>฿</span>
                                <span className="text-[32px] font-black leading-none tracking-tight"
                                    style={{ color: '#1A1A1A', fontFamily: "'Orbitron', monospace" }}>
                                    {billAmt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    onClick={() => pendingInvoice && setActivePanel('billing')}
                                    className="py-2.5 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 transition-all active:scale-95"
                                    style={pendingInvoice ? {
                                        background: `linear-gradient(135deg, ${G2}, ${G})`,
                                        color: '#1A1A1A',
                                    } : {
                                        background: '#FFFFFF',
                                        color: '#94A3B8',
                                        border: '1px solid rgba(0,0,0,0.08)',
                                        cursor: 'default',
                                    }}>
                                    <Wallet size={11} />{t('pay_now')}
                                </button>
                                <button
                                    onClick={() => setActivePanel('billing')}
                                    className="py-2.5 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 transition-all active:scale-95"
                                    style={{
                                        background: '#FFFFFF',
                                        color: '#64748B',
                                        border: '1px solid rgba(0,0,0,0.08)',
                                    }}>
                                    {t('details')}<ChevronRight size={11} />
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* ── LOAD CHART ── */}
                    <div className="referenceCard trendPlot" style={baseCard}>
                        <GoldLine />
                        <div className="px-4 pt-3.5 pb-1 flex items-center justify-between">
                            <div>
                                <p className="text-[12px] font-black" style={{ color: '#1A1A1A' }}>Load Pattern</p>
                                <p className="text-[8px] font-bold uppercase tracking-widest mt-0.5"
                                    style={{ color: 'rgba(26,26,26,0.6)' }}>Real-time · 24h</p>
                            </div>
                            <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg"
                                style={{ background: 'rgba(232,184,75,0.08)', border: `1px solid ${BR}` }}>
                                <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: G }} />
                                <span className="text-[8px] font-black uppercase tracking-widest" style={{ color: G }}>Live</span>
                            </div>
                        </div>
                        <div className="px-2 pb-3">
                            <LoadPatternChart projectId={selectedProject} />
                        </div>
                    </div>

                    {/* ── QUICK ACCESS ── */}
                    <div>
                        <p className="text-[8px] font-bold uppercase tracking-[0.25em] mb-3"
                            style={{ color: 'rgba(26,26,26,0.7)' }}>Quick Access</p>
                        <div className="grid grid-cols-3 gap-2">
                            {shortcuts.map(({ id, label, icon: Icon, accent }) => (
                                <button
                                    key={id}
                                    onClick={() => setActivePanel(id)}
                                    className="rounded-2xl py-4 flex flex-col items-center gap-2.5 transition-all active:scale-95"
                                    style={{
                                        background: accent ? 'rgba(232,184,75,0.1)' : S1,
                                        border: accent ? `1px solid rgba(232,184,75,0.25)` : `1px solid ${BR}`,
                                    }}>
                                    <div className="w-10 h-10 rounded-xl flex items-center justify-center"
                                        style={{
                                            background: accent
                                                ? `linear-gradient(135deg, ${G2}, ${G})`
                                                : '#FFFFFF',
                                        }}>
                                        <Icon size={16} strokeWidth={2}
                                            style={{ color: accent ? '#1A1A1A' : 'rgba(26,26,26,0.55)' }} />
                                    </div>
                                    <span className="text-[10px] font-black"
                                        style={{ color: accent ? G : 'rgba(26,26,26,0.7)' }}>
                                        {label}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
};

export default MobileDashboard;