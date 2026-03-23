import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Line, Bar } from 'react-chartjs-2';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    Title,
    Tooltip,
    Legend,
    TimeScale,
    Filler,
} from 'chart.js';
import 'chartjs-adapter-date-fns';
import { useApp } from '../../../../context/AppContext';
import { getApiBase } from 'services/api';
import { Download, RefreshCw, BarChart, Waves, ChevronDown, Check } from 'lucide-react';

ChartJS.register(
    CategoryScale, LinearScale, PointElement, LineElement,
    BarElement, Title, Tooltip, Legend, TimeScale, Filler
);

const COLORS = [
    '#f59e0b', // amber (brand primary)
    '#06b6d4', // cyan
    '#10b981', // emerald
    '#8b5cf6', // violet
    '#ec4899', // pink
    '#3b82f6', // blue
    '#ef4444', // red
    '#eab308', // yellow
];

/* ─── Custom MultiSelect Dropdown ─── */
const MultiSelect = ({ options, selected, onChange }) => {
    const [isOpen, setIsOpen] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        const handler = (e) => {
            if (ref.current && !ref.current.contains(e.target)) setIsOpen(false);
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    const toggleOption = (value) => {
        if (selected.includes(value)) {
            onChange(selected.filter(item => item !== value));
        } else if (selected.length < 5) {
            onChange([...selected, value]);
        }
    };

    return (
        <div className="relative flex-1" ref={ref}>
            <div
                className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5 text-sm text-slate-800 font-bold cursor-pointer flex justify-between items-center min-h-[40px] hover:border-yellow-400 transition-colors focus-visible:ring-2 focus-visible:ring-yellow-500"
                onClick={() => setIsOpen(!isOpen)}
                role="button"
                tabIndex={0}
                onKeyDown={e => e.key === 'Enter' && setIsOpen(!isOpen)}
            >
                <div className="truncate pr-2">
                    {selected.length === 0
                        ? <span className="text-slate-400 font-normal">Select Registers...</span>
                        : selected.length === 1
                            ? selected[0]
                            : `${selected.length} Selected`}
                </div>
                <ChevronDown size={16} className={`text-slate-400 transform transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </div>

            {isOpen && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-50 max-h-60 overflow-y-auto p-1">
                    {options.map(opt => {
                        const isSelected = selected.includes(opt);
                        return (
                            <div
                                key={opt}
                                className={`flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer text-xs transition-colors ${isSelected ? 'bg-yellow-50 text-yellow-700' : 'text-slate-700 hover:bg-slate-50'}`}
                                onClick={() => toggleOption(opt)}
                            >
                                <div className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${isSelected ? 'bg-yellow-500 border-yellow-500' : 'border-slate-300'}`}>
                                    {isSelected && <Check size={10} className="text-white" />}
                                </div>
                                <span>{opt}</span>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

/* ─── Custom SingleSelect Dropdown ─── */
const SingleSelect = ({ options, value, onChange, placeholder = 'Select...', renderOption }) => {
    const [isOpen, setIsOpen] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        const handler = (e) => {
            if (ref.current && !ref.current.contains(e.target)) setIsOpen(false);
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    const handleSelect = (opt) => { onChange(opt); setIsOpen(false); };

    const selectedLabel = useMemo(() => {
        if (!value) return placeholder;
        const found = options.find(o => (o.value || o) === value);
        if (found) return renderOption ? renderOption(found) : (found.label || found);
        return value;
    }, [value, options, placeholder, renderOption]);

    return (
        <div className="relative flex-1" ref={ref}>
            <div
                className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-800 cursor-pointer flex justify-between items-center min-h-[40px] hover:border-yellow-400 transition-colors"
                onClick={() => setIsOpen(!isOpen)}
                role="button"
                tabIndex={0}
                onKeyDown={e => e.key === 'Enter' && setIsOpen(!isOpen)}
            >
                <div className="truncate pr-2">
                    {value ? selectedLabel : <span className="text-slate-400">{placeholder}</span>}
                </div>
                <ChevronDown size={16} className={`text-slate-400 transform transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </div>

            {isOpen && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-50 max-h-60 overflow-y-auto p-1">
                    {options.map((opt, idx) => {
                        const val = opt.value || opt;
                        const label = renderOption ? renderOption(opt) : (opt.label || opt);
                        const isSelected = String(val) === String(value);
                        return (
                            <div
                                key={idx}
                                className={`flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer text-xs transition-colors ${isSelected ? 'bg-yellow-50 text-yellow-700 font-bold' : 'text-slate-700 hover:bg-slate-50'}`}
                                onClick={() => handleSelect(val)}
                            >
                                <span className="flex-1">{label}</span>
                                {isSelected && <Check size={14} className="text-yellow-600 flex-shrink-0" />}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

/* ─── Main TrendModule ─── */
const TrendModule = () => {
    const {
        selectedProject, selectedDevice, readingsByDevice,
        devices, selectedConverter, setSelectedConverter,
        setSelectedDevice, converters,
    } = useApp();

    const [mode, setMode] = useState('realtime');
    const [chartType, setChartType] = useState('line');
    const [historyData, setHistoryData] = useState({});
    const [isLoading, setIsLoading] = useState(false);
    const [timeRange, setTimeRange] = useState('1h');
    const [realtimeHistory, setRealtimeHistory] = useState([]);
    const [selectedParameters, setSelectedParameters] = useState(['Voltage_L1']);
    const [isSineWave, setIsSineWave] = useState(false);
    const [customStart, setCustomStart] = useState('');
    const [customEnd, setCustomEnd] = useState('');
    const chartRef = useRef(null);
    const abortControllerRef = useRef(null);
    const latestReadingRef = useRef(null);

    const hexToRgba = (hex, alpha) => {
        const h = hex.replace('#', '');
        const bigint = parseInt(h, 16);
        const r = (bigint >> 16) & 255;
        const g = (bigint >> 8) & 255;
        const b = bigint & 255;
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    };

    const availableParameters = useMemo(() => {
        const standardParams = [
            'Voltage_L1', 'Voltage_L2', 'Voltage_L3',
            'Current_L1', 'Current_L2', 'Current_L3',
            'ActivePower', 'ReactivePower', 'ApparentPower',
            'Frequency', 'PowerFactor', 'ActiveEnergy_kWh',
        ];
        if (!selectedDevice || !readingsByDevice[selectedDevice]) return standardParams;
        const reading = readingsByDevice[selectedDevice];
        const keys = Object.keys(reading).filter(k => !['id', 'device_id', 'timestamp', 'status'].includes(k));
        if (keys.length < 3) return Array.from(new Set([...standardParams, ...keys]));
        return keys.sort();
    }, [selectedDevice, readingsByDevice]);

    /* History fetch */
    useEffect(() => {
        if (mode === 'history' && selectedProject && selectedDevice && selectedParameters.length > 0) {
            if (timeRange !== 'custom' || (customStart && customEnd)) fetchHistory();
        }
        return () => { if (abortControllerRef.current) abortControllerRef.current.abort(); };
    }, [mode, timeRange, selectedParameters, selectedDevice, selectedProject, customStart, customEnd]);

    const fetchHistory = async () => {
        if (!selectedProject || !selectedDevice || selectedParameters.length === 0) return;
        if (abortControllerRef.current) abortControllerRef.current.abort();
        abortControllerRef.current = new AbortController();
        const signal = abortControllerRef.current.signal;
        setIsLoading(true);
        const API = getApiBase();
        const now = new Date();
        let start = new Date();
        let end = new Date();
        switch (timeRange) {
            case '1h': start.setHours(now.getHours() - 1); break;
            case '6h': start.setHours(now.getHours() - 6); break;
            case '24h': start.setHours(now.getHours() - 24); break;
            case '7d': start.setDate(now.getDate() - 7); break;
            case '30d': start.setDate(now.getDate() - 30); break;
            case 'custom':
                if (customStart) start = new Date(customStart);
                if (customEnd) end = new Date(customEnd);
                break;
            default: start.setHours(now.getHours() - 1);
        }
        const pad = (n) => String(n).padStart(2, '0');
        const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
        const newData = {};
        try {
            await Promise.all(selectedParameters.map(async (param) => {
                if (signal.aborted) return;
                const url = `${API}/history?project_id=${encodeURIComponent(selectedProject)}&device=${encodeURIComponent(selectedDevice)}&key=${encodeURIComponent(param)}&start=${encodeURIComponent(fmt(start))}&end=${encodeURIComponent(fmt(end))}`;
                try {
                    const res = await fetch(url, { signal });
                    newData[param] = res.ok ? (await res.json()).history?.map(d => ({ x: new Date(d.timestamp).getTime(), y: d.value })) || [] : [];
                } catch (e) { if (e.name !== 'AbortError') newData[param] = []; }
            }));
            if (!signal.aborted) setHistoryData(newData);
        } catch (e) { if (e.name !== 'AbortError') console.error(e); }
        finally { if (!signal.aborted) setIsLoading(false); }
    };

    /* Realtime updates */
    useEffect(() => {
        if (readingsByDevice && selectedDevice) latestReadingRef.current = readingsByDevice[selectedDevice];
    }, [readingsByDevice, selectedDevice]);

    useEffect(() => {
        if (mode !== 'realtime') return;
        const interval = setInterval(() => {
            const latest = latestReadingRef.current;
            if (!latest) return;
            setRealtimeHistory(prev => {
                const point = { t: Date.now() };
                selectedParameters.forEach(p => { point[p] = latest[p] !== undefined ? latest[p] : null; });
                return [...prev, point].slice(-60);
            });
        }, 1000);
        return () => clearInterval(interval);
    }, [mode, selectedParameters]);

    const chartData = useMemo(() => ({
        datasets: selectedParameters.map((param, index) => {
            const color = COLORS[index % COLORS.length];
            const data = mode === 'realtime'
                ? realtimeHistory.map(d => ({ x: d.t, y: d[param] || 0 }))
                : historyData[param] || [];
            return {
                label: param,
                data,
                borderColor: color,
                backgroundColor: chartType === 'area' ? hexToRgba(color, 0.12) : 'transparent',
                fill: chartType === 'area',
                tension: isSineWave ? 0.4 : 0.1,
                pointRadius: isSineWave ? 0 : 2,
                borderWidth: 2,
            };
        }),
    }), [mode, realtimeHistory, historyData, chartType, selectedParameters, isSineWave]);

    const fiveDPlugin = {
        id: 'fiveDPlugin',
        afterDatasetsDraw(chart) {
            const { ctx, chartArea } = chart;
            if (!chartArea) return;
            const t = (Date.now() % 2000) / 2000;
            chart.data.datasets.forEach((ds, i) => {
                const meta = chart.getDatasetMeta(i);
                if (!meta || !chart.isDatasetVisible(i) || !meta.data?.length) return;
                ctx.save();
                const color = ds.borderColor || '#f59e0b';
                ctx.globalAlpha = 0.25 + 0.1 * Math.sin(t * Math.PI * 2);
                ctx.strokeStyle = color;
                ctx.lineWidth = (ds.borderWidth || 2) + 1.5;
                ctx.shadowColor = color;
                ctx.shadowBlur = 12;
                ctx.beginPath();
                meta.data.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
                ctx.stroke();
                ctx.restore();
            });
        },
    };

    const chartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 600, easing: 'easeInOutQuart' },
        interaction: { intersect: false, mode: 'index' },
        scales: {
            x: {
                type: 'time',
                time: {
                    tooltipFormat: 'dd/MM/yyyy HH:mm:ss',
                    displayFormats: { millisecond: 'HH:mm:ss.SSS', second: 'HH:mm:ss', minute: 'HH:mm', hour: 'dd/MM HH:mm', day: 'dd/MM' },
                },
                grid: { color: 'rgba(0,0,0,0.05)' },
                ticks: { color: '#64748b', font: { size: 10, family: 'Rajdhani' } },
            },
            y: {
                grid: { color: 'rgba(0,0,0,0.05)' },
                ticks: { color: '#64748b', font: { size: 10, family: 'Rajdhani' } },
            },
        },
        plugins: {
            legend: {
                position: 'bottom',
                labels: { boxWidth: 12, color: '#475569', font: { size: 11, family: 'Rajdhani' } },
            },
            tooltip: {
                backgroundColor: '#ffffff',
                borderColor: '#e2e8f0',
                borderWidth: 1,
                titleColor: '#1e293b',
                bodyColor: '#475569',
                titleFont: { family: 'Orbitron' },
                bodyFont: { family: 'Rajdhani' },
                padding: 10,
                callbacks: { label: (ctx) => `${ctx.dataset.label}: ${Number(ctx.parsed.y).toFixed(2)}` },
            },
        },
    };

    return (
        <div className="flex flex-col h-full gap-6">
            {/* Header */}
            <div className="flex flex-wrap justify-between items-center gap-4">
                <div>
                    <h2 className="text-2xl font-bold font-orbitron text-slate-800">Advanced Trends</h2>
                    <p className="text-sm text-slate-500 font-rajdhani uppercase tracking-widest">
                        {mode} data visualization &amp; historical analytics
                    </p>
                </div>
                {/* Mode Switcher */}
                <div className="flex gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                    {['realtime', 'history'].map(m => (
                        <button
                            key={m}
                            onClick={() => setMode(m)}
                            className={`px-5 py-1.5 text-[10px] font-bold rounded-lg uppercase tracking-widest transition-all ${mode === m
                                ? 'bg-yellow-500 text-white shadow-sm shadow-yellow-500/30'
                                : 'text-slate-500 hover:text-slate-700'}`}
                        >
                            {m}
                        </button>
                    ))}
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 flex-1 min-h-0">
                {/* Controls Sidebar */}
                <div className="lg:col-span-1 h-full min-h-0 flex flex-col">
                    <div className="bg-white border border-slate-200 rounded-2xl shadow-sm relative p-5 h-full flex flex-col gap-5 overflow-y-auto pr-3">

                        {/* Device Selection */}
                        <div className="space-y-3">
                            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest border-l-2 border-slate-300 pl-2">
                                Device Selection
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] text-slate-500 uppercase font-medium">Converter</label>
                                <SingleSelect
                                    options={['', ...converters]}
                                    value={selectedConverter}
                                    onChange={(v) => setSelectedConverter(v)}
                                    placeholder="All"
                                    renderOption={(opt) => opt || 'All'}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] text-slate-500 uppercase font-medium">Meter</label>
                                <SingleSelect
                                    options={devices
                                        .filter(d => !selectedConverter || String(d.converter) === String(selectedConverter))
                                        .sort((a, b) => (a.name || '').localeCompare(b.name || ''))
                                        .map(d => ({ value: String(d.id), label: d.name || d.id || '' }))}
                                    value={selectedDevice}
                                    onChange={(v) => setSelectedDevice(String(v))}
                                    placeholder="Select device..."
                                    renderOption={(opt) => opt.label}
                                />
                            </div>
                        </div>

                        {/* Parameter Selection */}
                        <div className="space-y-3">
                            <div className="text-[10px] font-bold text-yellow-600 uppercase tracking-widest border-l-2 border-yellow-500 pl-2">
                                Parameters
                            </div>
                            <MultiSelect
                                options={availableParameters}
                                selected={selectedParameters}
                                onChange={setSelectedParameters}
                            />
                            <p className="text-[9px] text-slate-400">Max 5 parameters</p>
                        </div>

                        {/* Chart Settings */}
                        <div className="space-y-3">
                            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest border-l-2 border-slate-300 pl-2">
                                Chart Settings
                            </div>

                            {/* Sine Wave Toggle */}
                            <button
                                onClick={() => setIsSineWave(!isSineWave)}
                                className={`w-full flex items-center justify-between p-3 rounded-xl border transition-all ${isSineWave
                                    ? 'bg-yellow-50 border-yellow-400 text-yellow-700'
                                    : 'bg-slate-50 border-slate-200 text-slate-500 hover:border-yellow-300 hover:bg-yellow-50/50'}`}
                            >
                                <div className="flex items-center gap-2">
                                    <Waves size={15} />
                                    <span className="text-xs font-bold uppercase">Sine Wave Mode</span>
                                </div>
                                <div className={`w-2.5 h-2.5 rounded-full transition-colors ${isSineWave ? 'bg-yellow-500' : 'bg-slate-300'}`} />
                            </button>

                            <div className="space-y-1.5">
                                <label className="text-[10px] text-slate-500 uppercase font-medium">View Mode</label>
                                <select
                                    value={chartType}
                                    onChange={(e) => setChartType(e.target.value)}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:ring-2 focus:ring-yellow-500/20 focus:border-yellow-500 outline-none transition-all"
                                >
                                    <option value="line">Waves (Line)</option>
                                    <option value="area">Glow (Area)</option>
                                    <option value="bar">Columns (Bar)</option>
                                </select>
                            </div>

                            {mode === 'history' && (
                                <div className="space-y-1.5">
                                    <label className="text-[10px] text-slate-500 uppercase font-medium">Time Span</label>
                                    <select
                                        value={timeRange}
                                        onChange={(e) => setTimeRange(e.target.value)}
                                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:ring-2 focus:ring-yellow-500/20 focus:border-yellow-500 outline-none transition-all"
                                    >
                                        <option value="1h">Last 1 Hour</option>
                                        <option value="6h">Last 6 Hours</option>
                                        <option value="24h">Last 24 Hours</option>
                                        <option value="7d">Last 7 Days</option>
                                        <option value="30d">Last 30 Days</option>
                                        <option value="custom">Custom Range...</option>
                                    </select>
                                    {timeRange === 'custom' && (
                                        <div className="flex flex-col gap-2 mt-1">
                                            <div>
                                                <label className="text-[9px] text-slate-400 uppercase">Start From</label>
                                                <input type="datetime-local" className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 outline-none focus:border-yellow-500 transition-all mt-0.5" value={customStart} onChange={(e) => setCustomStart(e.target.value)} />
                                            </div>
                                            <div>
                                                <label className="text-[9px] text-slate-400 uppercase">End At</label>
                                                <input type="datetime-local" className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 outline-none focus:border-yellow-500 transition-all mt-0.5" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* System Actions */}
                        <div className="mt-auto space-y-3">
                            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest border-l-2 border-slate-300 pl-2">System</div>
                            <div className="grid grid-cols-2 gap-2">
                                <button className="flex flex-col items-center justify-center p-3 bg-slate-50 border border-slate-200 rounded-xl hover:bg-yellow-50 hover:border-yellow-300 transition-all group">
                                    <Download className="w-4 h-4 text-slate-400 group-hover:text-yellow-600 mb-1.5 transition-colors" />
                                    <span className="text-[8px] uppercase font-bold text-slate-500 group-hover:text-yellow-700">Export CSV</span>
                                </button>
                                <button
                                    onClick={() => mode === 'history' && fetchHistory()}
                                    className="flex flex-col items-center justify-center p-3 bg-slate-50 border border-slate-200 rounded-xl hover:bg-yellow-50 hover:border-yellow-300 transition-all group"
                                >
                                    <RefreshCw className={`w-4 h-4 text-slate-400 group-hover:text-yellow-600 mb-1.5 transition-colors ${isLoading ? 'animate-spin' : ''}`} />
                                    <span className="text-[8px] uppercase font-bold text-slate-500 group-hover:text-yellow-700">Refresh</span>
                                </button>
                            </div>
                            <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-xl flex items-center gap-3">
                                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_6px_#10b981] flex-shrink-0" />
                                <span className="text-[10px] uppercase font-bold text-emerald-600 tracking-tight">Realtime Engine Active</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Main Chart Area */}
                <div className="lg:col-span-3 min-h-[400px]">
                    <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 h-full flex flex-col relative overflow-hidden">
                        {isLoading && (
                            <div className="absolute inset-0 bg-white/80 backdrop-blur-sm z-10 flex items-center justify-center rounded-2xl">
                                <div className="flex flex-col items-center gap-3">
                                    <div className="w-8 h-8 border-2 border-yellow-500/30 border-t-yellow-500 rounded-full animate-spin" />
                                    <span className="text-[10px] uppercase tracking-widest font-bold text-yellow-600/70">Querying Database...</span>
                                </div>
                            </div>
                        )}

                        <div className="flex items-center justify-between mb-5">
                            <div className="flex items-center gap-2">
                                <BarChart className="w-4 h-4 text-yellow-500" />
                                <span className="text-xs font-bold font-orbitron uppercase text-slate-700">
                                    {mode === 'realtime' ? 'Live Streaming' : 'History Analysis'}
                                </span>
                            </div>
                            <div className="text-[10px] font-mono text-slate-400">
                                {selectedDevice
                                    ? devices.find(d => String(d.id) === String(selectedDevice))?.name
                                    : 'NO DEVICE SELECTED'}
                            </div>
                        </div>

                        <div className="flex-1 min-h-0">
                            {chartType === 'bar' ? (
                                <Bar data={chartData} options={chartOptions} />
                            ) : (
                                <Line ref={chartRef} data={chartData} options={chartOptions} plugins={[fiveDPlugin]} />
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default TrendModule;
