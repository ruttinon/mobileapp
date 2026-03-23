import React, { useEffect, useState } from 'react';
import api from 'services/api';
import { ClipboardList, Wrench, Calendar, Plus, X, CheckCircle2, Truck, UserCheck, MessageSquare } from 'lucide-react';
import { useApp } from '../../../../context/AppContext';
import { useDialog } from '../../../../context/DialogContext';

const phaseConfig = p => {
    const map = {
        ordered:    { label: 'รับเรื่องแล้ว',           color: 'text-blue-600',    bg: 'bg-blue-50',    icon: ClipboardList },
        contacted:  { label: 'ติดต่อกลับแล้ว',          color: 'text-amber-600',   bg: 'bg-amber-50',   icon: MessageSquare },
        scheduled:  { label: 'นัดหมายแล้ว',             color: 'text-violet-600',  bg: 'bg-violet-50',  icon: Calendar },
        installing: { label: 'กำลังเข้าดำเนินการ',       color: 'text-cyan-600',    bg: 'bg-cyan-50',    icon: Truck },
        verifying:  { label: 'ตรวจสอบความเรียบร้อย',    color: 'text-emerald-600', bg: 'bg-emerald-50', icon: UserCheck },
        completed:  { label: 'เสร็จสิ้น',               color: 'text-slate-500',   bg: 'bg-slate-100',  icon: CheckCircle2 },
    };
    return map[p] || { label: p, color: 'text-slate-600', bg: 'bg-slate-50', icon: Wrench };
};

const MobileServiceCenter = () => {
    const { selectedProject } = useApp();
    const { showAlert } = useDialog();
    const [jobs, setJobs] = useState([]);
    const [loading, setLoading] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [req, setReq] = useState({ title: '', note: '', date: '' });
    const [submitting, setSubmitting] = useState(false);

    const loadJobs = async () => {
        setLoading(true);
        const res = await api.service.listJobs(selectedProject);
        setJobs((res && res.items) || []);
        setLoading(false);
    };

    useEffect(() => { loadJobs(); }, [selectedProject]);

    const submit = async () => {
        if (!req.title) return showAlert('แจ้งเตือน', 'กรุณาระบุหัวข้อบริการ');
        setSubmitting(true);
        try {
            await api.service.createJob({
                project_id: selectedProject, title: req.title,
                note: req.note + (req.date ? `\n(Requested Date: ${req.date})` : '')
            });
            try {
                await api.notifications.create({
                    project_id: selectedProject, title: 'New Service Request',
                    message: `User requested: ${req.title}`, type: 'info'
                });
            } catch {}
            await showAlert('สำเร็จ', 'ส่งคำร้องเรียบร้อย');
            setShowModal(false); setReq({ title: '', note: '', date: '' });
            loadJobs();
        } catch { showAlert('ผิดพลาด', 'เกิดข้อผิดพลาด'); }
        finally { setSubmitting(false); }
    };

    const TIMELINE_STEPS = ['ordered', 'contacted', 'scheduled', 'completed'];
    const PHASE_ORDER = ['ordered','contacted','scheduled','installing','verifying','completed'];

    return (
        <div className="flex flex-col h-full overflow-hidden font-rajdhani">

            {/* Request Modal */}
            {showModal && (
                <div className="fixed inset-0 z-50 flex items-end">
                    <div className="absolute inset-0 bg-slate-900/30 backdrop-blur-sm" onClick={() => setShowModal(false)} />
                    <div className="relative w-full bg-white rounded-t-3xl p-5 space-y-4 shadow-2xl"
                        style={{paddingBottom: 'calc(env(safe-area-inset-bottom, 12px) + 20px)'}}>
                        <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto -mt-1 mb-3" />
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-lg font-black text-slate-900">แจ้งปัญหา / บริการ</h3>
                                <p className="text-[11px] text-slate-400">ทีมงานพร้อมดูแลตลอด 24 ชม.</p>
                            </div>
                            <button onClick={() => setShowModal(false)} className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center">
                                <X size={15} className="text-slate-500" />
                            </button>
                        </div>
                        {[
                            { placeholder: 'หัวข้อเรื่อง เช่น ไฟดับ, ขอติดตั้งเพิ่ม', key: 'title', type: 'text' },
                            { placeholder: 'รายละเอียดปัญหา...', key: 'note', type: 'textarea' },
                        ].map(f => (
                            f.type === 'textarea'
                                ? <textarea key={f.key} placeholder={f.placeholder} rows={3} value={req[f.key]}
                                    onChange={e => setReq({ ...req, [f.key]: e.target.value })}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-sm text-slate-800 focus:outline-none focus:border-amber-300 placeholder:text-slate-400 resize-none" />
                                : <input key={f.key} type={f.type} placeholder={f.placeholder} value={req[f.key]}
                                    onChange={e => setReq({ ...req, [f.key]: e.target.value })}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3.5 text-sm text-slate-800 focus:outline-none focus:border-amber-300 placeholder:text-slate-400" />
                        ))}
                        <input type="date" value={req.date} onChange={e => setReq({ ...req, date: e.target.value })}
                            className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3.5 text-sm text-slate-800 focus:outline-none focus:border-amber-300" />
                        <button onClick={submit} disabled={submitting}
                            className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-500 text-white font-black shadow-lg shadow-amber-300/30 active:scale-[0.98] transition-all disabled:opacity-60 flex items-center justify-center gap-2">
                            {submitting ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Plus size={16} />}
                            ส่งคำร้อง
                        </button>
                    </div>
                </div>
            )}

            {/* ── HEADER ── */}
            <div className="flex-none px-4 pt-5 pb-3 space-y-4">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-2xl font-black text-slate-900 tracking-tight leading-none">Service Center</h2>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-0.5">ติดตามสถานะงานบริการ</p>
                    </div>
                    <button onClick={() => setShowModal(true)}
                        className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-500 text-white font-black text-xs shadow-md shadow-amber-300/30 active:scale-95 transition-all">
                        <Plus size={14} /> แจ้งเรื่อง
                    </button>
                </div>
            </div>

            {/* ── LIST ── */}
            <div className="flex-1 overflow-y-auto px-4 pb-32 space-y-3">
                {loading ? (
                    <div className="flex justify-center items-center py-20">
                        <div className="w-7 h-7 rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
                    </div>
                ) : jobs.length === 0 ? (
                    <div className="flex flex-col items-center py-14 gap-4 border-2 border-dashed border-slate-200 rounded-3xl">
                        <div className="w-14 h-14 rounded-full bg-slate-50 flex items-center justify-center">
                            <Wrench size={26} className="text-slate-300" />
                        </div>
                        <div className="text-center">
                            <p className="font-bold text-slate-600 text-sm">ยังไม่มีประวัติการบริการ</p>
                            <p className="text-xs text-slate-400 mt-1">แจ้งปัญหาหรือขอรับบริการได้เลย</p>
                        </div>
                        <button onClick={() => setShowModal(true)} className="text-xs text-amber-600 font-black underline">แจ้งเรื่องเลย</button>
                    </div>
                ) : (
                    jobs.map(j => {
                        const phase = phaseConfig(j.phase);
                        const StatusIcon = phase.icon;
                        const phaseIdx = PHASE_ORDER.indexOf(j.phase);
                        return (
                            <div key={j.id} className="bg-white border border-slate-100 rounded-3xl overflow-hidden shadow-sm">
                                {/* Status bar */}
                                <div className={`h-1 ${
                                    j.phase === 'completed' ? 'bg-gradient-to-r from-emerald-400 to-emerald-300' :
                                    j.phase === 'installing' || j.phase === 'verifying' ? 'bg-gradient-to-r from-amber-400 to-yellow-300' :
                                    'bg-gradient-to-r from-blue-400 to-blue-300'
                                }`} />
                                <div className="p-4">
                                    {/* Header */}
                                    <div className="flex items-start justify-between mb-3">
                                        <div className="flex items-center gap-2.5">
                                            <div className={`w-9 h-9 rounded-2xl flex items-center justify-center ${phase.bg}`}>
                                                <StatusIcon size={16} className={phase.color} />
                                            </div>
                                            <div>
                                                <div className={`text-[12px] font-black ${phase.color}`}>{phase.label}</div>
                                                <div className="text-[9px] text-slate-400 font-mono">#{j.id.substring(0, 8)}</div>
                                            </div>
                                        </div>
                                        <span className="text-[10px] text-slate-400 bg-slate-50 border border-slate-100 px-2 py-1 rounded-xl">
                                            {(j.created_at || '').split('T')[0]}
                                        </span>
                                    </div>

                                    <h4 className="text-[15px] font-black text-slate-800 mb-1.5">{j.title}</h4>
                                    {j.note && (
                                        <p className="text-[12px] text-slate-500 bg-slate-50 rounded-2xl p-3 border border-slate-100 leading-relaxed">{j.note}</p>
                                    )}

                                    {j.appointment_date && (
                                        <div className="flex items-center gap-2.5 mt-3 bg-amber-50 border border-amber-100 rounded-2xl p-3">
                                            <Calendar size={14} className="text-amber-600 flex-shrink-0" />
                                            <div>
                                                <div className="text-[9px] font-black text-amber-600 uppercase tracking-wider">วันนัดหมาย</div>
                                                <div className="text-[13px] font-black text-slate-800">
                                                    {new Date(j.appointment_date).toLocaleDateString('th-TH', { dateStyle: 'long' })}
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Mini timeline */}
                                    <div className="mt-4 pt-3 border-t border-slate-100">
                                        <div className="flex items-center justify-between relative px-1">
                                            <div className="absolute left-1 right-1 top-[10px] h-px bg-slate-100" />
                                            {TIMELINE_STEPS.map((step, si) => {
                                                const stepIdx = PHASE_ORDER.indexOf(step);
                                                const done = phaseIdx >= stepIdx;
                                                const labels = ['แจ้ง','ติดต่อ','นัดหมาย','เสร็จ'];
                                                return (
                                                    <div key={step} className="flex flex-col items-center gap-1.5 relative">
                                                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                                                            done ? 'bg-amber-400 border-amber-400' : 'bg-white border-slate-200'
                                                        }`}>
                                                            {done && <div className="w-2 h-2 rounded-full bg-white" />}
                                                        </div>
                                                        <span className={`text-[9px] font-black ${done ? 'text-slate-600' : 'text-slate-300'}`}>{labels[si]}</span>
                                                    </div>
                                                );
                                            })}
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

export default MobileServiceCenter;