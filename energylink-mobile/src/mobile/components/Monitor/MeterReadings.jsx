import React from 'react';
import { useApp } from '../../../context/AppContext';

const groups = {
    power: /power|kva|kvar|watt|^p[_0-9]|^kw$|^pf/i,
    energy: /energy|wh|varh|vah/i,
    quality: /thd|harmonic|unbalance|flicker|frequency|hz/i,
    ui: /volt|current|ampere|^[uvi]([_0-9]|$)/i,
};

export default function MeterReadings({ tab, search, status, inspect }) {
    const { devices=[], readings=[], deviceStatus={}, selectedDevice } = useApp();
    const byDevice = new Map();
    for (const r of readings) {
        const id = String(r.device_id);
        if (!byDevice.has(id)) byDevice.set(id, new Map());
        const bucket = byDevice.get(id);
        if (!bucket.has(r.parameter) || (bucket.get(r.parameter)._ts || 0) <= (r._ts || 0)) {
            bucket.set(r.parameter, r);
        }
    }
    const visible = devices.filter(d => {
        if (tab) return !selectedDevice || String(d.id) === String(selectedDevice);
        return (status === 'all' || String(deviceStatus[d.id]).toLowerCase() === status)
            && [d.id, d.name].some(v => String(v ?? '').toLowerCase().includes(search.trim().toLowerCase()));
    });
    if (!visible.length) return <p role="status">ไม่พบอุปกรณ์</p>;
    return visible.map(d => {
        const state = String(deviceStatus[d.id] || 'unknown').toLowerCase();
        const rows = Array.from(byDevice.get(String(d.id))?.values() || []);
        const filtered = groups[tab] ? rows.filter(r => groups[tab].test(r.parameter))
            : tab === 'overview' ? rows : rows.slice(0, tab ? 6 : 3);
        return <section key={d.id} className="wowMeter">
            <header><strong>{d.name || d.id}</strong>
                <span data-status={state}>{state.toUpperCase()}</span></header>
            {filtered.map(r => <div key={r.parameter} className="wowReading">
                <div>{r.parameter}<small>{r._ts ? new Date(r._ts).toLocaleString('th-TH') : 'ไม่มีเวลาบันทึก'}</small></div>
                <b>{r.value == null || r.value === '' ? '—' : String(r.value)} {r.unit}</b>
            </div>)}
            {!filtered.length && <p>ไม่มีค่าที่อ่านได้ในหมวดนี้</p>}
            {!tab && <button type="button" onClick={() => inspect(String(d.id))}>ดูค่าทั้งหมด ({rows.length}) →</button>}
        </section>;
    });
}
