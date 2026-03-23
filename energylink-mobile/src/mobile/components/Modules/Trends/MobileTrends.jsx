import React, { useState, useEffect } from 'react';
import { useApp } from '../../../../context/AppContext';
import { Line } from 'react-chartjs-2';
import {
    Chart as ChartJS, CategoryScale, LinearScale, PointElement,
    LineElement, Title, Tooltip, Legend, TimeScale, Filler
} from 'chart.js';
import 'chartjs-adapter-date-fns';
import { RefreshCw, Zap, Activity, ChevronDown } from 'lucide-react';
import { getApiBase } from 'services/api';
import { authFetch } from '../../../../services/authFetch';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, TimeScale, Filler);

const PARAMS = [
    { value: 'ActivePower_Total', label: 'Active Power', unit: 'kW' },
    { value: 'ActiveEnergy_Import', label: 'Energy', unit: 'kWh' },
    { value: 'Voltage_L1', label: 'Voltage L1', unit: 'V' },
    { value: 'Current_L1', label: 'Current L1', unit: 'A' },
    { value: 'Frequency', label: 'Frequency', unit: 'Hz' },
];

const MobileTrends = () => {
    const { devices = [], selectedProject } = useApp();
    const [selectedDevice, setSelectedDevice] = useState(devices[0]?.id || '');
    const [parameter, setParameter] = useState('ActivePower_Total');
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (devices.length > 0 && !selectedDevice) setSelectedDevice(devices[0].id);
    }, [devices]);

    const fetchData = async () => {
        if (!selectedDevice || !selectedProject) return;
        setLoading(true);
        try {
            const end = new Date();
            const start = new Date(end.getTime() - 24 * 60 * 60 * 1000);
            const fmt = d => d.toISOString().slice(0, 19).replace('T', ' ');
            const API = getApiBase();
            const res = await authFetch(
                `${API}/history?project_id=${selectedProject}&device=${selectedDevice}&key=${parameter}&start=${fmt(start)}&end=${fmt(end)}`
            );
            if (res.ok) { const j = await res.json(); setData(j.history || []); }
        } catch {} finally { setLoading(false); }
    };

    useEffect(() => { fetchData(); }, [selectedDevice, parameter, selectedProject]);

    const values = data.map(d => Number(d.value));
    const stats = {
        min: values.length ? Math.min(...values) : null,
        avg: values.length ? values.reduce((a, b) => a + b, 0) / values.length : null,
        max: values.length ? Math.max(...values) : null,
    };

    const currentParam = PARAMS.find(p => p.value === parameter) || PARAMS[0];

    const chartData = {
        datasets: [{
            label: currentParam.label,
            data: data.map(d => ({ x: new Date(d.timestamp), y: Number(d.value) })),
            borderColor: '#d97706',
            backgroundColor: ctx => {
                const g = ctx.chart.ctx.createLinearGradient(0, 0, 0, 260);
                g.addColorStop(0, 'rgba(217,119,6,0.18)');
                g.addColorStop(1, 'rgba(217,119,6,0)');
                return g;
            },
            borderWidth: 2.5,
            pointRadius: 0,
            pointHoverRadius: 5,
            pointHoverBackgroundColor: '#d97706',
            fill: true,
            tension: 0.4,
        }]
    };

    const chartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
            legend: { display: false },
            tooltip: {
                backgroundColor: '#fff',
                titleColor: '#1e293b',
                bodyColor: '#64748b',
                borderColor: '#f1f5f9',
                borderWidth: 1,
                padding: 12,
                displayColors: false,
                cornerRadius: 12,
                titleFont: { family: 'Rajdhani', size: 12, weight: 'bold' },
                bodyFont: { family: 'JetBrains Mono', size: 13 },
                callbacks: {
                    label: ctx => `${ctx.parsed.y.toFixed(2)} ${currentParam.unit}`
                }
            }
        },
        scales: {
            x: {
                type: 'time',
                time: { unit: 'hour', displayFormats: { hour: 'HH:mm' } },
                grid: { display: false },
                border: { display: false },
                ticks: { color: '#94a3b8', font: { family: 'Rajdhani', size: 10 }, maxRotation: 0, maxTicksLimit: 6 }
            },
            y: {
                grid: { color: 'rgba(0,0,0,0.04)', drawBorder: false },
                border: { display: false },
                ticks: { color: '#94a3b8', font: { family: 'JetBrains Mono', size: 10 }, padding: 8 }
            }
        }
    };

    return (
        <div className="flex flex-col h-full overflow-hidden font-rajdhani">

            {/* ── CONTROLS ── */}
            <div className="flex-none px-4 pt-5 pb-3 space-y-4">
                {/* Title row */}
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-2xl font-black text-slate-900 tracking-tight leading-none">Trends</h2>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-0.5">24H Performance</p>
                    </div>
                    <button onClick={fetchData}
                        className={`w-10 h-10 rounded-2xl bg-white border border-slate-100 flex items-center justify-center shadow-sm text-amber-600 active:scale-90 transition-all ${loading ? 'animate-spin' : ''}`}>
                        <RefreshCw size={16} strokeWidth={2.5} />
                    </button>
                </div>

                {/* Selectors */}
                <div className="grid grid-cols-2 gap-2.5">
                    {[
                        { value: selectedDevice, onChange: setSelectedDevice, items: devices.map(d => ({ value: d.id, label: d.name })), icon: Activity },
                        { value: parameter, onChange: setParameter, items: PARAMS.map(p => ({ value: p.value, label: `${p.label} (${p.unit})` })), icon: Zap },
                    ].map((sel, i) => {
                        const Icon = sel.icon;
                        return (
                            <div key={i} className="relative bg-white border border-slate-100 rounded-2xl shadow-sm overflow-hidden">
                                <Icon size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-amber-500 pointer-events-none" />
                                <select value={sel.value} onChange={e => sel.onChange(e.target.value)}
                                    className="w-full bg-transparent pl-8 pr-7 py-3 text-[12px] font-bold text-slate-700 focus:outline-none appearance-none">
                                    {sel.items.map(it => <option key={it.value} value={it.value}>{it.label}</option>)}
                                </select>
                                <ChevronDown size={12} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                            </div>
                        );
                    })}
                </div>

                {/* Stat pills */}
                <div className="grid grid-cols-3 gap-2">
                    {[
                        { label: 'Min', value: stats.min },
                        { label: 'Avg', value: stats.avg },
                        { label: 'Max', value: stats.max },
                    ].map((s, i) => (
                        <div key={i} className="bg-white border border-slate-100 rounded-2xl px-3 py-2.5 text-center shadow-sm">
                            <div className="text-[9px] text-slate-400 font-black uppercase tracking-widest mb-1">{s.label}</div>
                            <div className="text-[15px] font-black font-mono text-slate-800">
                                {s.value !== null ? s.value.toFixed(1) : '—'}
                            </div>
                            <div className="text-[9px] text-amber-500 mt-0.5">{currentParam.unit}</div>
                        </div>
                    ))}
                </div>
            </div>

            {/* ── CHART ── */}
            <div className="flex-1 mx-4 mb-32 bg-white border border-slate-100 rounded-3xl overflow-hidden shadow-sm relative"
                style={{minHeight: 220}}>
                {loading ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                        <div className="w-7 h-7 rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
                        <span className="text-[11px] text-slate-400 font-bold uppercase tracking-widest">Loading...</span>
                    </div>
                ) : data.length > 0 ? (
                    <div className="absolute inset-0 p-4">
                        <Line data={chartData} options={chartOptions} />
                    </div>
                ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-300">
                        <Activity size={40} strokeWidth={1} />
                        <span className="text-[11px] font-bold uppercase tracking-widest">No Data</span>
                    </div>
                )}
            </div>
        </div>
    );
};

export default MobileTrends;