import React, { useState } from 'react';
import { useApp } from '../../../context/AppContext';
import { Search, Server, SlidersHorizontal, Layers, BarChart3, Radio } from 'lucide-react';
import EnterpriseMonitor from '../../../components/Monitor/Enterprise/EnterpriseMonitor';
import SummaryModule from '../../../components/Monitor/DetailedView/SummaryModule';
import OverviewModule from '../../../components/Monitor/DetailedView/OverviewModule';
import PowerModule from '../../../components/Monitor/DetailedView/PowerModule';
import EnergyModule from '../../../components/Monitor/DetailedView/EnergyModule';
import QualityModule from '../../../components/Monitor/DetailedView/QualityModule';
import UIModule from '../../../components/Monitor/DetailedView/UIModule';

/* ─── Design tokens (Premium White & Gold) ─── */
const G   = '#D4AF37';
const G2  = '#F3E6C3';
const BG  = '#FAFAFA';
const S1  = '#FFFFFF';
const S2  = '#FFFFFF';
const BR  = 'rgba(212,175,55,0.18)';

const MobileMonitor = () => {
    const { devices = [], deviceStatus = {}, selectedDevice, setSelectedDevice, t } = useApp();
    const [searchTerm,   setSearchTerm]   = useState('');
    const [filterStatus, setFilterStatus] = useState('all');
    const [viewMode,     setViewMode]     = useState('enterprise');
    const [activeTab,    setActiveTab]    = useState('summary');

    const onlineCount = devices.filter(d =>
        String(deviceStatus?.[String(d?.id)] || '').toLowerCase() === 'online'
    ).length;

    const detailTabs = [
        { id: 'summary',  label_key: 'summary'  },
        { id: 'overview', label_key: 'overview' },
        { id: 'power',    label_key: 'power'    },
        { id: 'energy',   label_key: 'energy'   },
        { id: 'quality',  label_key: 'quality'  },
        { id: 'ui',       label_key: 'iv_tab'   },
    ];

    /* micro pulse bars — decorative signal */
    const bars = Array.from({ length: 32 }, (_, i) => ({
        h: 15 + Math.round(Math.abs(Math.sin(i * 0.72 + 1.2)) * 85),
    }));

    return (
        <div className="flex flex-col h-full min-h-0 overflow-hidden"
            style={{ background: BG, color: '#1A1A1A', fontFamily: "'DM Sans', sans-serif" }}>

            {/* ══════════ TOP PANEL (fixed, never scrolls) ══════════ */}
            <div className="flex-none z-10"
                style={{
                    background: S1,
                    borderBottom: `1px solid ${BR}`,
                    boxShadow: `0 6px 24px rgba(212,175,55,0.12), 0 2px 10px rgba(0,0,0,0.04)`,
                }}>

                <div className="px-4 pt-3 pb-2 space-y-2">

                    {/* ── Title row ── */}
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-[8px] font-bold uppercase tracking-[0.25em] mb-0.5"
                                style={{ color: '#B8972A' }}>Energy Management</p>
                            <h2 className="text-[18px] font-black tracking-tight leading-none"
                                style={{ color: '#1A1A1A', fontFamily: "'Orbitron', monospace" }}>
                                Live Monitor
                            </h2>
                        </div>

                        <div className="flex items-center gap-2">
                            {/* Online count */}
                            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl"
                                style={{
                                    background: 'rgba(52,211,153,0.1)',
                                    border: '1px solid rgba(52,211,153,0.3)',
                                }}>
                                <span className="relative flex h-1.5 w-1.5">
                                    <span className="animate-ping absolute inset-0 rounded-full bg-emerald-500 opacity-50" />
                                    <span className="relative rounded-full h-1.5 w-1.5 bg-emerald-500" />
                                </span>
                                <span className="text-[10px] font-black text-emerald-600">{onlineCount} online</span>
                            </div>

                            {/* Server icon */}
                            <div className="w-8 h-8 rounded-xl flex items-center justify-center"
                                style={{ background: 'rgba(232,184,75,0.08)', border: `1px solid ${BR}` }}>
                                <Server size={13} style={{ color: G }} />
                            </div>
                        </div>
                    </div>

                    <div className="flex items-end gap-[2px] h-6 px-1 rounded-xl overflow-hidden"
                        style={{ background: 'rgba(212,175,55,0.06)', border: '1px solid rgba(212,175,55,0.18)' }}>
                        {bars.map((b, i) => (
                            <div key={i} className="flex-1 rounded-sm"
                                style={{
                                    height: `${b.h}%`,
                                    background: `linear-gradient(to top, ${G2}66, ${G}CC)`,
                                    opacity: 0.4 + (b.h / 200),
                                }} />
                        ))}
                    </div>

                    <div className="flex items-center gap-1.5 p-1 rounded-xl"
                        style={{ background: '#F5F5F0', border: '1px solid rgba(0,0,0,0.06)' }}>
                        {[
                            { id: 'enterprise', label: 'Enterprise', icon: Layers   },
                            { id: 'detailed',   label: 'Detailed',   icon: BarChart3 },
                        ].map(({ id, label, icon: Icon }) => {
                            const active = viewMode === id;
                            return (
                                <button key={id} onClick={() => setViewMode(id)}
                                    className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[10px] font-semibold transition-all duration-200"
                                    style={active ? {
                                        background: `linear-gradient(135deg, ${G2}, ${G})`,
                                        color: '#1A1A1A',
                                        boxShadow: `0 2px 8px rgba(212,175,55,0.28)`,
                                    } : {
                                        color: '#64748B',
                                        background: '#FFFFFF',
                                        border: '1px solid rgba(0,0,0,0.15)',
                                    }}>
                                    <Icon size={10} />
                                    {label}
                                </button>
                            );
                        })}
                    </div>

                    {/* ── Enterprise controls ── */}
                    {viewMode === 'enterprise' && (
                        <div className="space-y-2">
                            {/* Search */}
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3"
                                    style={{ color: '#CBD5E1' }} />
                                <input
                                    type="text"
                                    placeholder="Search devices..."
                                    value={searchTerm}
                                    onChange={e => setSearchTerm(e.target.value)}
                                    className="w-full rounded-xl pl-9 pr-4 py-2 text-[12px] focus:outline-none transition-all"
                                    style={{
                                        background: '#FFFFFF',
                                        border: '1px solid rgba(0,0,0,0.18)',
                                        color: '#1A1A1A',
                                    }}
                                />
                            </div>

                            {/* Filter pills */}
                            <div className="flex gap-1.5">
                                {[
                                    { id: 'all',     label: 'All'     },
                                    { id: 'online',  label: 'Online'  },
                                    { id: 'offline', label: 'Offline' },
                                ].map(f => {
                                    const active = filterStatus === f.id;
                                    const bg =
                                        !active ? '#FFFFFF' :
                                        f.id === 'online'  ? 'rgba(52,211,153,0.15)' :
                                        f.id === 'offline' ? 'rgba(248,113,113,0.15)' :
                                        `linear-gradient(135deg, ${G2}, ${G})`;
                                    const color =
                                        !active ? '#64748B' :
                                        f.id === 'online'  ? '#16C784' :
                                        f.id === 'offline' ? '#FF4D4F' : '#1A1A1A';
                                    const border =
                                        !active ? '1px solid rgba(0,0,0,0.15)' :
                                        f.id === 'online'  ? '1px solid rgba(52,211,153,0.3)' :
                                        f.id === 'offline' ? '1px solid rgba(248,113,113,0.3)' :
                                        '1px solid transparent';

                                    return (
                                        <button key={f.id} onClick={() => setFilterStatus(f.id)}
                                            className="flex-1 py-1.5 rounded-xl text-[10px] font-semibold transition-all duration-200"
                                            style={{ background: bg, color, border }}>
                                            {f.label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* ── Detailed controls ── */}
                    {viewMode === 'detailed' && (
                        <div className="space-y-2">
                            {/* Tab strip */}
                            <div className="flex gap-1.5 overflow-x-auto pb-0.5" style={{ scrollbarWidth: 'none' }}>
                                {detailTabs.map(tab => {
                                    const active = activeTab === tab.id;
                                    return (
                                        <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                                            className="flex-shrink-0 px-3 py-1.5 rounded-xl text-[10px] font-black whitespace-nowrap transition-all duration-200"
                                            style={active ? {
                                                background: `linear-gradient(135deg, ${G2}, ${G})`,
                                                color: '#1A1A1A',
                                                boxShadow: `0 2px 8px rgba(232,184,75,0.3)`,
                                            } : {
                                                background: '#FFFFFF',
                                                color: '#64748B',
                                                border: '1px solid rgba(0,0,0,0.18)',
                                            }}>
                                            {t(tab.label_key)}
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Device picker */}
                            <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl"
                                style={{
                                    background: '#FFFFFF',
                                    border: `1px solid rgba(0,0,0,0.2)`,
                                }}>
                                <SlidersHorizontal size={12} style={{ color: G, flexShrink: 0 }} />
                                <select
                                    className="flex-1 bg-transparent text-[13px] focus:outline-none min-w-0"
                                    style={{ color: '#1A1A1A' }}
                                    value={selectedDevice || ''}
                                    onChange={e => setSelectedDevice(e.target.value || '')}>
                                    <option value="" style={{ background: S2 }}>ทั้งหมด (Overview)</option>
                                    {devices.map(d => (
                                        <option key={d.id} value={String(d.id)} style={{ background: S2 }}>
                                            {d.name || d.id}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    )}

                </div>
            </div>
            {/* ══ end TOP PANEL ══ */}

            {/* ══════════ SCROLLABLE CONTENT ══════════ */}
            <div className="flex-1 min-h-0 overflow-y-auto" style={{ scrollbarWidth: 'none' }}>
                <div className="px-4 pt-4 pb-32 space-y-3">
                    {viewMode === 'detailed' ? (
                        <>
                            {activeTab === 'summary'  && <SummaryModule />}
                            {activeTab === 'overview' && <OverviewModule />}
                            {activeTab === 'power'    && <PowerModule />}
                            {activeTab === 'energy'   && <EnergyModule />}
                            {activeTab === 'quality'  && <QualityModule />}
                            {activeTab === 'ui'       && <UIModule />}
                        </>
                    ) : (
                        <EnterpriseMonitor />
                    )}
                </div>
            </div>

        </div>
    );
};

export default MobileMonitor;