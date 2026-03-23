import React, { useState, useEffect } from 'react';
import { useApp } from '../../../../context/AppContext';
import {
    AlertTriangle,
    Activity,
    ShieldAlert,
    CheckCircle,
    Clock,
    Search,
    RefreshCw,
} from 'lucide-react';
import { getApiBase } from 'services/api';

const AlarmModule = () => {
    const { selectedProject } = useApp();
    const [alarms, setAlarms] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [filterSeverity, setFilterSeverity] = useState('all');
    const [searchTerm, setSearchTerm] = useState('');

    const fetchAlarms = async () => {
        setIsLoading(true);
        try {
            const API = getApiBase();
            const url = selectedProject
                ? `${API}/alert/logs?project_id=${selectedProject}`
                : `${API}/alert/logs`;
            const res = await fetch(url);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const ct = res.headers.get('content-type') || '';
            if (!ct.includes('application/json')) throw new Error('Invalid JSON from /api/alert/logs');
            const data = await res.json();
            setAlarms(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error('Failed to fetch alarms:', err);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchAlarms();
        const timer = setInterval(fetchAlarms, 10000);
        return () => clearInterval(timer);
    }, [selectedProject]);

    const filteredAlarms = alarms.filter(a => {
        const severityMatch = filterSeverity === 'all' || a.severity?.toLowerCase().includes(filterSeverity);
        const searchMatch =
            (a.device_name || a.device_id || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            (a.message || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            (a.rule_name || '').toLowerCase().includes(searchTerm.toLowerCase());
        return severityMatch && searchMatch;
    });

    const stats = {
        total: alarms.length,
        critical: alarms.filter(a => a.severity?.toLowerCase().includes('crit')).length,
        warning: alarms.filter(a => a.severity?.toLowerCase().includes('warn')).length,
        normal: alarms.filter(
            a => !a.severity?.toLowerCase().includes('crit') && !a.severity?.toLowerCase().includes('warn')
        ).length,
    };

    const getSeverityBadge = (s) => {
        const sev = s?.toLowerCase() || '';
        if (sev.includes('crit'))
            return (
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-50 text-red-600 border border-red-200 uppercase tracking-tight">
                    Critical
                </span>
            );
        if (sev.includes('warn'))
            return (
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-600 border border-amber-200 uppercase tracking-tight">
                    Warning
                </span>
            );
        return (
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-600 border border-emerald-200 uppercase tracking-tight">
                Normal
            </span>
        );
    };

    return (
        <div className="flex flex-col h-full gap-6">
            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold font-orbitron text-slate-800">Alarm Center</h2>
                    <p className="text-sm text-slate-500 font-rajdhani uppercase tracking-[0.2em]">
                        System Security &amp; Real-time Alerts
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <div className="bg-white border border-slate-200 rounded-lg px-4 py-2 flex items-center gap-4 shadow-sm">
                        <div className="flex flex-col items-end">
                            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Active State</span>
                            <span className="text-xs font-mono text-yellow-600">{new Date().toLocaleTimeString()}</span>
                        </div>
                        <div className="w-px h-8 bg-slate-200" />
                        <ShieldAlert className="w-5 h-5 text-red-500 animate-pulse" />
                    </div>
                </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                    { label: 'Total Logs', value: stats.total, color: 'text-slate-800', icon: Activity, bg: 'bg-slate-50', border: 'border-slate-200' },
                    { label: 'Critical', value: stats.critical, color: 'text-red-600', icon: ShieldAlert, bg: 'bg-red-50', border: 'border-red-100' },
                    { label: 'Warnings', value: stats.warning, color: 'text-amber-600', icon: AlertTriangle, bg: 'bg-amber-50', border: 'border-amber-100' },
                    { label: 'Normal', value: stats.normal, color: 'text-emerald-600', icon: CheckCircle, bg: 'bg-emerald-50', border: 'border-emerald-100' },
                ].map((s, i) => (
                    <div key={i} className={`bg-white rounded-2xl p-5 border ${s.border} shadow-sm flex items-center justify-between`}>
                        <div>
                            <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-1 font-bold">{s.label}</div>
                            <div className={`text-3xl font-bold font-orbitron ${s.color}`}>{s.value}</div>
                        </div>
                        <div className={`w-10 h-10 rounded-xl ${s.bg} flex items-center justify-center`}>
                            <s.icon className={`w-5 h-5 ${s.color}`} />
                        </div>
                    </div>
                ))}
            </div>

            {/* Main Content */}
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 flex-1 min-h-0">
                {/* Filters Sidebar */}
                <div className="lg:col-span-1">
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
                        <div className="space-y-4">
                            <div className="text-[10px] font-bold text-yellow-600 uppercase tracking-widest border-l-2 border-yellow-500 pl-2">
                                Search &amp; Filter
                            </div>
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                <input
                                    type="text"
                                    placeholder="Search logs..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-10 pr-4 py-2.5 text-sm text-slate-800 focus:ring-2 focus:ring-yellow-500/20 focus:border-yellow-500 outline-none transition-all placeholder:text-slate-400"
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-[10px] text-slate-500 uppercase font-bold ml-1 tracking-widest">
                                    Severity Level
                                </label>
                                <select
                                    value={filterSeverity}
                                    onChange={(e) => setFilterSeverity(e.target.value)}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5 text-sm text-slate-800 focus:ring-2 focus:ring-yellow-500/20 focus:border-yellow-500 outline-none transition-all"
                                >
                                    <option value="all">All Severities</option>
                                    <option value="crit">Critical Only</option>
                                    <option value="warn">Warnings Only</option>
                                    <option value="info">Information Only</option>
                                </select>
                            </div>
                        </div>

                        <div className="pt-4 border-t border-slate-100">
                            <button
                                onClick={fetchAlarms}
                                className="w-full py-3 bg-slate-50 hover:bg-yellow-50 rounded-xl transition-all border border-slate-200 hover:border-yellow-400 flex items-center justify-center gap-3 group"
                            >
                                <RefreshCw className={`w-4 h-4 text-slate-400 group-hover:text-yellow-600 transition-colors ${isLoading ? 'animate-spin' : ''}`} />
                                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 group-hover:text-yellow-700">
                                    Refresh Logs
                                </span>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Alarm List */}
                <div className="lg:col-span-3 min-h-0 flex flex-col">
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col h-full overflow-hidden">
                        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                            <div className="flex items-center gap-2">
                                <Activity className="w-4 h-4 text-yellow-500" />
                                <span className="text-xs font-bold font-orbitron uppercase text-slate-700">
                                    Live Alert Stream
                                </span>
                            </div>
                            <div className="text-[10px] font-bold tracking-[0.3em] text-slate-400 uppercase">
                                Total Items: {filteredAlarms.length}
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto">
                            <table className="w-full text-left">
                                <thead className="sticky top-0 bg-slate-50 z-10 text-[10px] uppercase font-bold text-slate-500 tracking-widest border-b border-slate-100">
                                    <tr>
                                        <th className="py-3 px-5">Device</th>
                                        <th className="py-3 px-5">Event Type</th>
                                        <th className="py-3 px-5">Message</th>
                                        <th className="py-3 px-5">Severity</th>
                                        <th className="py-3 px-5">Timestamp</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {isLoading ? (
                                        <tr>
                                            <td colSpan="5" className="py-20 text-center">
                                                <div className="flex flex-col items-center gap-3">
                                                    <div className="w-8 h-8 border-2 border-yellow-500/20 border-t-yellow-500 rounded-full animate-spin" />
                                                    <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400">
                                                        Loading Logs...
                                                    </span>
                                                </div>
                                            </td>
                                        </tr>
                                    ) : filteredAlarms.length === 0 ? (
                                        <tr>
                                            <td colSpan="5" className="py-20 text-center text-slate-400 text-sm italic">
                                                No alerts found matching criteria.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredAlarms.map((a, i) => (
                                            <tr key={i} className="hover:bg-yellow-50/50 transition-colors group">
                                                <td className="py-4 px-5">
                                                    <div className="flex flex-col">
                                                        <span className="text-sm font-bold text-slate-700 group-hover:text-yellow-700 transition-colors uppercase font-rajdhani">
                                                            {a.device_name || a.device_id}
                                                        </span>
                                                        <span className="text-[10px] font-mono text-slate-400 mt-0.5">
                                                            ID: {a.device_id}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="py-4 px-5">
                                                    <span className="text-xs font-medium text-slate-600">
                                                        {a.rule_name || 'System Event'}
                                                    </span>
                                                </td>
                                                <td className="py-4 px-5 max-w-[300px]">
                                                    <p className="text-xs text-slate-500 group-hover:text-slate-600 truncate">
                                                        {a.message || 'No additional data available'}
                                                    </p>
                                                </td>
                                                <td className="py-4 px-5">{getSeverityBadge(a.severity)}</td>
                                                <td className="py-4 px-5">
                                                    <div className="flex items-center gap-2 text-slate-400">
                                                        <Clock className="w-3 h-3" />
                                                        <span className="text-[10px] font-mono whitespace-nowrap">
                                                            {new Date(a.time).toLocaleString()}
                                                        </span>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AlarmModule;
