import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../../../context/AppContext';
import { Zap, BarChart3, ChevronDown } from 'lucide-react';
import { Bar } from 'react-chartjs-2';
import { authFetch } from '../../../../services/authFetch';
import { getApiBase } from 'services/api';

const MobileConsumption = () => {
    const { selectedProject, devices = [] } = useApp();
    const [selectedDevice, setSelectedDevice] = useState(devices[0]?.id || '');
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (devices.length > 0 && !selectedDevice) setSelectedDevice(devices[0].id);
    }, [devices]);

    const fetchHistory = async () => {
        if (!selectedProject || !selectedDevice) return;
        setLoading(true);
        try {
            const end = new Date();
            const start = new Date(end.getTime() - 24 * 60 * 60 * 1000);
            const fmt = d => d.toISOString().slice(0, 19).replace('T', ' ');
            const API = getApiBase();
            const res = await authFetch(`${API}/history?project_id=${selectedProject}&device=${selectedDevice}&key=ActiveEnergy_Import&start=${fmt(start)}&end=${fmt(end)}`);
            if (res.ok) { const j = await res.json(); setHistory(j.history || []); }
        } catch {} finally { setLoading(false); }
    };

    useEffect(() => { fetchHistory(); }, [selectedDevice, selectedProject]);

    const stats = useMemo(() => {
        if (!history.length) return { total: 0, last: 0 };
        const values = history.map(d => Number(d.value));
        const total = values[values.length - 1] - values[0];
        return { total: total > 0 ? total : 0, last: values[values.length - 1] };
    }, [history]);

    // Build hourly buckets for a nicer bar chart
    const hourlyData = useMemo(() => {
        const buckets = Array.from({ length: 24 }, (_, i) => ({ hour: i, value: 0 }));
        history.forEach(d => {
            const h = new Date(d.timestamp).getHours();
            buckets[h].value = Math.max(buckets[h].value, Number(d.value));
        });
        return buckets;
    }, [history]);

    const chartData = {
        labels: hourlyData.map(b => `${String(b.hour).padStart(2, '0')}:00`),
        datasets: [{
            label: 'kWh',
            data: hourlyData.map(b => b.value),
            backgroundColor: ctx => {
                const g = ctx.chart.ctx.createLinearGradient(0, 0, 0, 200);
                g.addColorStop(0, '#f59e0b');
                g.addColorStop(1, '#fde68a');
                return g;
            },
            borderRadius: 6,
            borderSkipped: false,
        }]
    };

    const chartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: {
            backgroundColor: '#fff', titleColor: '#1e293b', bodyColor: '#64748b',
            borderColor: '#f1f5f9', borderWidth: 1, padding: 10, cornerRadius: 10,
            displayColors: false,
            callbacks: { label: ctx => `${Number(ctx.raw).toFixed(2)} kWh` }
        }},
        scales: {
            x: { grid: { display: false }, border: { display: false }, ticks: { color: '#94a3b8', font: { size: 9 }, maxRotation: 0, maxTicksLimit: 6 } },
            y: { grid: { color: 'rgba(0,0,0,0.04)' }, border: { display: false }, ticks: { color: '#94a3b8', font: { size: 9 }, padding: 6 } }
        }
    };

    return (
        <div className="flex flex-col h-full overflow-hidden font-rajdhani">

            {/* ── HEADER ── */}
            <div className="flex-none px-4 pt-5 pb-3 space-y-4">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-2xl font-black text-slate-900 tracking-tight leading-none">Consumption</h2>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-0.5">Energy Usage · 24H</p>
                    </div>
                    <div className="w-10 h-10 rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center shadow-sm">
                        <BarChart3 size={16} className="text-amber-600" />
                    </div>
                </div>

                {/* Device selector */}
                <div className="relative bg-white border border-slate-100 rounded-2xl shadow-sm overflow-hidden">
                    <Zap size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-amber-500 pointer-events-none" />
                    <select value={selectedDevice} onChange={e => setSelectedDevice(e.target.value)}
                        className="w-full bg-transparent pl-9 pr-8 py-3.5 text-[13px] font-bold text-slate-700 focus:outline-none appearance-none">
                        {devices.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </select>
                    <ChevronDown size={13} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                </div>

                {/* Hero stat */}
                <div className="relative bg-gradient-to-br from-amber-500 to-yellow-400 rounded-3xl p-6 overflow-hidden"
                    style={{boxShadow: '0 8px 32px -8px rgba(245,158,11,0.4)'}}>
                    <div className="absolute top-0 right-0 w-40 h-40 rounded-full bg-white/10 blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none" />
                    <div className="relative">
                        <div className="text-white/70 text-[11px] font-black uppercase tracking-widest mb-2">Total Consumption (24h)</div>
                        <div className="flex items-end gap-2">
                            <span className="text-[52px] font-black text-white leading-none">{stats.total.toFixed(1)}</span>
                            <span className="text-xl text-white/70 font-bold mb-2">kWh</span>
                        </div>
                        <div className="flex items-center gap-1.5 mt-3">
                            <span className="relative flex h-2 w-2">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-60" />
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-white" />
                            </span>
                            <span className="text-[10px] text-white/80 font-bold uppercase tracking-wider">Recording Live Data</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* ── CHART ── */}
            <div className="flex-1 mx-4 mb-32 bg-white border border-slate-100 rounded-3xl overflow-hidden shadow-sm relative"
                style={{minHeight: 180}}>
                {loading ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                        <div className="w-7 h-7 rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
                    </div>
                ) : history.length > 0 ? (
                    <div className="absolute inset-0 p-4">
                        <Bar data={chartData} options={chartOptions} />
                    </div>
                ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-300">
                        <BarChart3 size={40} strokeWidth={1} />
                        <span className="text-[11px] font-bold uppercase tracking-widest">No Data Available</span>
                    </div>
                )}
            </div>
        </div>
    );
};

export default MobileConsumption;