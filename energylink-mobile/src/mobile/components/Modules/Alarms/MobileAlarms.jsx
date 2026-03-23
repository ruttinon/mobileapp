import React, { useState, useEffect } from 'react';
import { useApp } from '../../../../context/AppContext';
import { ShieldAlert, AlertTriangle, CheckCircle, Clock, Bell } from 'lucide-react';
import { getApiBase } from 'services/api';

const MobileAlarms = () => {
    const { selectedProject, t } = useApp();
    const [alarms, setAlarms] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('all');

    useEffect(() => {
        const fetch_ = async () => {
            setLoading(true);
            try {
                const API = getApiBase();
                const url = selectedProject ? `${API}/alert/logs?project_id=${selectedProject}` : `${API}/alert/logs`;
                const res = await fetch(url);
                if (res.ok) { const d = await res.json(); setAlarms(Array.isArray(d) ? d : []); }
            } catch {} finally { setLoading(false); }
        };
        fetch_();
        const t_ = setInterval(fetch_, 10000);
        return () => clearInterval(t_);
    }, [selectedProject]);

    const filtered = alarms.filter(a => {
        const s = a.severity?.toLowerCase() || '';
        if (filter === 'critical') return s.includes('crit');
        if (filter === 'warning') return s.includes('warn');
        return true;
    });

    const critCount = alarms.filter(a => a.severity?.toLowerCase().includes('crit')).length;
    const warnCount = alarms.filter(a => a.severity?.toLowerCase().includes('warn')).length;

    const getSeverity = s => {
        const sl = s?.toLowerCase() || '';
        if (sl.includes('crit')) return { icon: ShieldAlert, dot: 'bg-red-500', line: 'bg-red-100', text: 'text-red-600', badge: 'bg-red-50 text-red-600 border-red-100' };
        if (sl.includes('warn')) return { icon: AlertTriangle, dot: 'bg-amber-400', line: 'bg-amber-50', text: 'text-amber-600', badge: 'bg-amber-50 text-amber-600 border-amber-100' };
        return { icon: CheckCircle, dot: 'bg-emerald-500', line: 'bg-emerald-50', text: 'text-emerald-600', badge: 'bg-emerald-50 text-emerald-600 border-emerald-100' };
    };

    const FILTERS = [
        { id: 'all', label: t('all') || 'All', count: alarms.length },
        { id: 'critical', label: t('critical') || 'Critical', count: critCount },
        { id: 'warning', label: t('warning') || 'Warning', count: warnCount },
    ];

    return (
        <div className="flex flex-col h-full overflow-hidden font-rajdhani">

            {/* ── HEADER ── */}
            <div className="flex-none px-4 pt-5 pb-3 space-y-4">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-2xl font-black text-slate-900 tracking-tight leading-none">{t('notifications')}</h2>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-0.5">System Alerts</p>
                    </div>
                    <div className="relative">
                        <div className="w-10 h-10 rounded-2xl bg-white border border-red-100 flex items-center justify-center shadow-sm">
                            <Bell size={16} className="text-red-500" />
                        </div>
                        {critCount > 0 && (
                            <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500 text-white text-[9px] font-black flex items-center justify-center ring-2 ring-white">
                                {critCount}
                            </span>
                        )}
                    </div>
                </div>

                {/* Summary row */}
                <div className="grid grid-cols-3 gap-2">
                    {[
                        { label: 'Total', value: alarms.length, cls: 'bg-white border-slate-100' },
                        { label: 'Critical', value: critCount, cls: 'bg-red-50 border-red-100' },
                        { label: 'Warning', value: warnCount, cls: 'bg-amber-50 border-amber-100' },
                    ].map((s, i) => (
                        <div key={i} className={`${s.cls} border rounded-2xl px-3 py-2.5 text-center shadow-sm`}>
                            <div className="text-[9px] text-slate-400 font-black uppercase tracking-widest mb-1">{s.label}</div>
                            <div className="text-[22px] font-black text-slate-800 leading-none">{s.value}</div>
                        </div>
                    ))}
                </div>

                {/* Filter tabs */}
                <div className="flex bg-slate-100 rounded-2xl p-1 gap-1">
                    {FILTERS.map(f => (
                        <button key={f.id} onClick={() => setFilter(f.id)}
                            className={`flex-1 py-2 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all duration-200 ${
                                filter === f.id
                                    ? 'bg-white text-slate-800 shadow-sm'
                                    : 'text-slate-400 hover:text-slate-600'
                            }`}>
                            {f.label} {f.count > 0 && <span className="text-[9px] opacity-60">({f.count})</span>}
                        </button>
                    ))}
                </div>
            </div>

            {/* ── LIST ── */}
            <div className="flex-1 overflow-y-auto px-4 pb-32 space-y-2.5">
                {loading ? (
                    <div className="flex flex-col items-center justify-center py-20 gap-3">
                        <div className="w-7 h-7 rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
                        <span className="text-[11px] text-slate-400 uppercase tracking-widest">Loading...</span>
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 gap-3 border-2 border-dashed border-slate-200 rounded-3xl">
                        <CheckCircle size={40} strokeWidth={1} className="text-emerald-400" />
                        <p className="text-sm text-slate-400">{t('no_alarms_found')}</p>
                    </div>
                ) : (
                    filtered.map((alarm, idx) => {
                        const sev = getSeverity(alarm.severity);
                        const Icon = sev.icon;
                        return (
                            <div key={idx}
                                className={`bg-white rounded-2xl border border-slate-100 overflow-hidden shadow-sm`}
                                style={{ animationDelay: `${idx * 40}ms` }}>
                                <div className={`h-[3px] ${sev.dot}`} />
                                <div className="p-4">
                                    <div className="flex items-start gap-3">
                                        <div className={`mt-0.5 w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${sev.line}`}>
                                            <Icon size={16} className={sev.text} />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between gap-2 mb-1">
                                                <span className="text-[13px] font-black text-slate-800 truncate">
                                                    {alarm.device_name || alarm.device_id || 'SYSTEM'}
                                                </span>
                                                <span className="text-[10px] text-slate-400 font-mono whitespace-nowrap flex-shrink-0">
                                                    {new Date(alarm.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                </span>
                                            </div>
                                            <p className="text-[12px] text-slate-500 leading-relaxed">{alarm.message}</p>
                                            <div className="flex items-center gap-2 mt-2.5">
                                                <span className={`px-2 py-0.5 rounded-lg border text-[9px] font-black uppercase tracking-wide ${sev.badge}`}>
                                                    {alarm.severity || 'info'}
                                                </span>
                                                {alarm.rule_name && (
                                                    <span className="px-2 py-0.5 rounded-lg border border-slate-100 bg-slate-50 text-[9px] text-slate-400 font-bold uppercase">
                                                        {alarm.rule_name}
                                                    </span>
                                                )}
                                                <span className="ml-auto text-[9px] text-slate-400 flex items-center gap-1">
                                                    <Clock size={9} />
                                                    {new Date(alarm.timestamp).toLocaleDateString()}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>
        </div>
    );
};

export default MobileAlarms;