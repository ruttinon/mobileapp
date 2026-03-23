import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../../../context/AppContext';
import { ComposedChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { TrendingUp } from 'lucide-react';
import { api } from 'services/api';
import useMeasure from '../../../../hooks/useMeasure';

const fmt = val => new Intl.NumberFormat('th-TH', { style: 'currency', currency: 'THB', maximumFractionDigits: 0 }).format(val || 0);

const MobileCostAnalysis = () => {
    const { selectedProject } = useApp();
    const [viewMode, setViewMode] = useState('daily');
    const [timelineMonths, setTimelineMonths] = useState([]);
    const [selectedMonthIndex, setSelectedMonthIndex] = useState(0);
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [summary, setSummary] = useState({ totalCost: 0, totalEnergy: 0, avgDailyCost: 0, avgDailyEnergy: 0, peakDay: null, peakEnergy: 0 });
    const [chartRef, chartSize] = useMeasure();

    useEffect(() => {
        const months = [];
        for (let i = 3; i >= 0; i--) {
            const d = new Date(); d.setMonth(d.getMonth() - i);
            months.push({ year: d.getFullYear(), month: String(d.getMonth() + 1).padStart(2, '0'), label: d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }) });
        }
        setTimelineMonths(months);
        setSelectedMonthIndex(months.length - 1);
    }, []);

    const fetchData = async (mi = selectedMonthIndex) => {
        if (!selectedProject || timelineMonths.length === 0) return;
        setLoading(true);
        try {
            const { year, month } = timelineMonths[mi];
            let result = [];
            if (viewMode === 'daily') {
                const j = await api.get(`/billing/daily/${year}-${month}?project_id=${selectedProject}`);
                if (j?.data) result = j.data.map(item => ({ day: item.day || item.date?.slice(-2) || 'N/A', cost: parseFloat(item.total_cost || 0), energy: parseFloat(item.total_energy || 0) }));
            } else {
                const j = await api.get(`/billing/monthly/${year}?project_id=${selectedProject}`);
                if (j?.data) result = j.data.map(item => ({ month: item.month || '', cost: parseFloat(item.total_cost || 0), energy: parseFloat(item.total_energy || 0) }));
            }
            let totalCost = 0, totalEnergy = 0, maxCost = 0, peakDay = null, maxEnergy = 0;
            result.forEach(item => {
                totalCost += item.cost || 0; totalEnergy += item.energy || 0;
                if ((item.cost || 0) > maxCost) { maxCost = item.cost; peakDay = item.day || item.month; }
                if ((item.energy || 0) > maxEnergy) maxEnergy = item.energy;
            });
            const count = result.length || 1;
            setSummary({ totalCost, totalEnergy, avgDailyCost: totalCost / count, avgDailyEnergy: totalEnergy / count, peakDay, peakEnergy: maxEnergy });
            setData(result);
        } catch {} finally { setLoading(false); }
    };

    useEffect(() => { if (timelineMonths.length > 0) fetchData(selectedMonthIndex); }, [viewMode, selectedMonthIndex, selectedProject, timelineMonths]);

    const safeData = useMemo(() => (Array.isArray(data) ? data.map(d => ({ ...d, cost: Number(d.cost || 0), energy: Number(d.energy || 0) })) : []), [data]);

    const STATS = [
        { label: 'Total Cost', value: fmt(summary.totalCost), sub: 'Period', color: 'text-amber-700', bg: 'bg-amber-50 border-amber-100' },
        { label: 'Total Energy', value: `${summary.totalEnergy.toFixed(1)} kWh`, sub: 'Period', color: 'text-blue-700', bg: 'bg-blue-50 border-blue-100' },
        { label: 'Avg Daily', value: fmt(summary.avgDailyCost), sub: 'Per day', color: 'text-violet-700', bg: 'bg-violet-50 border-violet-100' },
        { label: 'Peak Energy', value: `${summary.peakEnergy.toFixed(1)} kWh`, sub: summary.peakDay || '—', color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-100' },
    ];

    const customTooltip = ({ active, payload, label }) => {
        if (!active || !payload?.length) return null;
        return (
            <div className="bg-white border border-slate-100 rounded-2xl p-3 shadow-xl text-xs font-rajdhani">
                <div className="font-black text-slate-700 mb-1.5">{label}</div>
                <div className="text-amber-600 font-bold">{fmt(payload[0]?.value)}</div>
                <div className="text-slate-400">{Number(payload[1]?.value || 0).toFixed(1)} kWh</div>
            </div>
        );
    };

    return (
        <div className="flex flex-col h-full overflow-hidden font-rajdhani">

            {/* ── HEADER ── */}
            <div className="flex-none px-4 pt-5 pb-3 space-y-4">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-2xl font-black text-slate-900 tracking-tight leading-none">Cost Analysis</h2>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-0.5">
                            {timelineMonths.length > 0 ? timelineMonths[selectedMonthIndex]?.label : ''}
                        </p>
                    </div>
                    <div className="w-10 h-10 rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center shadow-sm">
                        <TrendingUp size={16} className="text-amber-600" />
                    </div>
                </div>

                {/* Timeline slider */}
                {timelineMonths.length > 0 && (
                    <div className="bg-white border border-slate-100 rounded-2xl px-4 py-3 shadow-sm space-y-2">
                        <div className="flex justify-between text-[10px] font-black text-slate-400 uppercase tracking-widest">
                            <span>-3M</span>
                            {timelineMonths.map(m => <span key={m.label}>{m.label}</span>)}
                        </div>
                        <input type="range" min={0} max={timelineMonths.length - 1} value={selectedMonthIndex}
                            onChange={e => setSelectedMonthIndex(parseInt(e.target.value))}
                            className="w-full" />
                    </div>
                )}

                {/* View toggle */}
                <div className="flex bg-slate-100 rounded-2xl p-1">
                    {[
                        { id: 'daily', label: 'Daily' },
                        { id: 'monthly', label: 'Monthly' },
                    ].map(v => (
                        <button key={v.id} onClick={() => setViewMode(v.id)}
                            className={`flex-1 py-2.5 rounded-xl text-[12px] font-black transition-all duration-200 ${
                                viewMode === v.id ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-400'
                            }`}>
                            {v.label}
                        </button>
                    ))}
                </div>

                {/* Stats grid */}
                <div className="grid grid-cols-2 gap-2">
                    {STATS.map((s, i) => (
                        <div key={i} className={`${s.bg} border rounded-2xl px-3.5 py-3`}>
                            <div className="text-[9px] text-slate-400 font-black uppercase tracking-widest mb-1">{s.label}</div>
                            <div className={`text-[16px] font-black ${s.color} leading-tight`}>{s.value}</div>
                            <div className="text-[9px] text-slate-400 mt-0.5">{s.sub}</div>
                        </div>
                    ))}
                </div>
            </div>

            {/* ── CHART ── */}
            <div ref={chartRef} className="flex-1 mx-4 mb-32 bg-white border border-slate-100 rounded-3xl overflow-hidden shadow-sm relative"
                style={{minHeight: 180}}>
                {loading ? (
                    <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-7 h-7 rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
                    </div>
                ) : chartSize.width > 0 && safeData.length > 0 ? (
                    <div className="absolute inset-0 p-3">
                        <ResponsiveContainer width="100%" height="100%">
                            <ComposedChart data={safeData} margin={{ top: 10, right: 10, left: -20, bottom: 10 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                                <XAxis dataKey={viewMode === 'daily' ? 'day' : 'month'} stroke="#cbd5e1"
                                    tick={{ fontSize: 10, fill: '#94a3b8', fontFamily: 'Rajdhani' }} tickLine={false} />
                                <YAxis yAxisId="left" stroke="transparent" tick={{ fontSize: 10, fill: '#f59e0b', fontFamily: 'Rajdhani' }} tickLine={false} />
                                <YAxis yAxisId="right" orientation="right" stroke="transparent" tick={{ fontSize: 10, fill: '#94a3b8', fontFamily: 'Rajdhani' }} tickLine={false} />
                                <Tooltip content={customTooltip} />
                                <Bar yAxisId="left" dataKey="cost" fill="#f59e0b" radius={[6, 6, 0, 0]} maxBarSize={32} />
                                <Bar yAxisId="right" dataKey="energy" fill="#e2e8f0" radius={[6, 6, 0, 0]} maxBarSize={32} />
                            </ComposedChart>
                        </ResponsiveContainer>
                    </div>
                ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-300">
                        <TrendingUp size={40} strokeWidth={1} />
                        <span className="text-[11px] font-bold uppercase tracking-widest">No Data</span>
                    </div>
                )}
            </div>
        </div>
    );
};

export default MobileCostAnalysis;