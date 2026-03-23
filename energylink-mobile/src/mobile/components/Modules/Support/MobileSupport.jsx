import React, { useEffect, useState } from 'react';
import { useApp } from '../../../../context/AppContext';
import { useDialog } from '../../../../context/DialogContext';
import api from 'services/api';
import { Send, Phone, User as UserIcon, Upload, History, Paperclip, X, CheckCircle2 } from 'lucide-react';

const MobileSupport = () => {
    const { selectedProject, projectName } = useApp();
    const { showAlert } = useDialog();
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [description, setDescription] = useState('');
    const [files, setFiles] = useState([]);
    const [submitting, setSubmitting] = useState(false);
    const [history, setHistory] = useState([]);
    const [activeTab, setActiveTab] = useState('form');
    const [sent, setSent] = useState(false);

    const disabled = !selectedProject || !name || !phone || !description || submitting;

    const loadHistory = async () => {
        if (!selectedProject) return;
        const res = await api.support.list(selectedProject);
        setHistory((res && res.data) || []);
    };

    useEffect(() => { loadHistory(); }, [selectedProject]);

    const onFileChange = e => setFiles(Array.from(e.target.files || []));

    const onSubmit = async () => {
        if (disabled) return;
        setSubmitting(true);
        try {
            const fd = new FormData();
            fd.append('name', name); fd.append('phone', phone);
            fd.append('project_name', projectName || selectedProject);
            fd.append('description', description);
            for (const f of files) fd.append('files', f);
            const res = await api.support.submit(selectedProject, fd);
            if (res && res.status === 'ok') {
                try {
                    await api.notifications.create({
                        username: 'admin', project_id: selectedProject,
                        title: 'Support Request',
                        message: `${name} (${phone}) • ${description.slice(0, 140)}`,
                        type: 'warning'
                    });
                } catch {}
                setName(''); setPhone(''); setDescription(''); setFiles([]);
                setSent(true); setTimeout(() => setSent(false), 3000);
                await loadHistory();
                setActiveTab('history');
            } else {
                showAlert('Error', 'ส่งคำร้องไม่สำเร็จ');
            }
        } catch { showAlert('Error', 'เกิดข้อผิดพลาด'); }
        finally { setSubmitting(false); }
    };

    return (
        <div className="flex flex-col h-full overflow-hidden font-rajdhani">

            {/* ── HEADER ── */}
            <div className="flex-none px-4 pt-5 pb-3 space-y-4">
                <div>
                    <h2 className="text-2xl font-black text-slate-900 tracking-tight leading-none">Support</h2>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-0.5">แจ้งปัญหา · ส่งคำร้อง</p>
                </div>

                {/* Tabs */}
                <div className="flex bg-slate-100 rounded-2xl p-1">
                    {[
                        { id: 'form', label: 'แจ้งปัญหา', icon: Send },
                        { id: 'history', label: 'ประวัติ', icon: History },
                    ].map(tab => {
                        const Icon = tab.icon;
                        return (
                            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                                className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-[12px] font-black transition-all duration-200 ${
                                    activeTab === tab.id ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-400'
                                }`}>
                                <Icon size={13} />{tab.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* ── CONTENT ── */}
            <div className="flex-1 overflow-y-auto px-4 pb-32">
                {activeTab === 'form' ? (
                    <div className="space-y-3 pt-1">
                        {/* Success state */}
                        {sent && (
                            <div className="flex items-center gap-3 bg-emerald-50 border border-emerald-200 rounded-2xl p-4">
                                <CheckCircle2 size={20} className="text-emerald-600 flex-shrink-0" />
                                <div>
                                    <div className="font-black text-emerald-700 text-sm">ส่งคำร้องเรียบร้อย!</div>
                                    <div className="text-[11px] text-emerald-600">ทีมงานจะติดต่อกลับโดยเร็ว</div>
                                </div>
                            </div>
                        )}

                        {/* Name */}
                        <div className="relative bg-white border border-slate-100 rounded-2xl shadow-sm overflow-hidden">
                            <UserIcon size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-amber-500 pointer-events-none" />
                            <input type="text" placeholder="ชื่อผู้แจ้ง" value={name}
                                onChange={e => setName(e.target.value)}
                                className="w-full bg-transparent pl-10 pr-4 py-4 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none" />
                        </div>

                        {/* Phone */}
                        <div className="relative bg-white border border-slate-100 rounded-2xl shadow-sm overflow-hidden">
                            <Phone size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-amber-500 pointer-events-none" />
                            <input type="tel" placeholder="เบอร์โทรศัพท์" value={phone}
                                onChange={e => setPhone(e.target.value)}
                                className="w-full bg-transparent pl-10 pr-4 py-4 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none" />
                        </div>

                        {/* Description */}
                        <div className="bg-white border border-slate-100 rounded-2xl shadow-sm overflow-hidden">
                            <textarea placeholder="อธิบายปัญหาที่เกิดขึ้น..." value={description}
                                onChange={e => setDescription(e.target.value)} rows={4}
                                className="w-full bg-transparent px-4 py-4 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none resize-none" />
                        </div>

                        {/* File upload */}
                        <div>
                            <input type="file" multiple onChange={onFileChange} className="hidden" id="support-files" />
                            <label htmlFor="support-files"
                                className="flex items-center gap-2 w-full py-3.5 px-4 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 text-slate-500 font-bold text-sm cursor-pointer hover:border-amber-300 hover:bg-amber-50/30 transition-all">
                                <Paperclip size={15} className="text-amber-500" />
                                {files.length > 0 ? `แนบ ${files.length} ไฟล์แล้ว` : 'แนบรูปภาพหรือไฟล์'}
                                {files.length > 0 && (
                                    <button onClick={e => { e.preventDefault(); setFiles([]); }}
                                        className="ml-auto w-5 h-5 rounded-full bg-slate-200 flex items-center justify-center">
                                        <X size={10} />
                                    </button>
                                )}
                            </label>
                        </div>

                        {/* Submit */}
                        <button onClick={onSubmit} disabled={disabled}
                            className={`w-full py-4 rounded-2xl font-black text-[14px] transition-all flex items-center justify-center gap-2 ${
                                disabled
                                    ? 'bg-slate-100 text-slate-400 border border-slate-200'
                                    : 'bg-gradient-to-r from-amber-400 to-yellow-500 text-white shadow-lg shadow-amber-300/30 active:scale-[0.98]'
                            }`}>
                            {submitting
                                ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                : <Send size={15} />
                            }
                            ส่งคำร้อง
                        </button>
                    </div>
                ) : (
                    <div className="space-y-2.5 pt-1">
                        {history.length === 0 ? (
                            <div className="flex flex-col items-center py-14 gap-3 border-2 border-dashed border-slate-200 rounded-3xl">
                                <History size={36} strokeWidth={1} className="text-slate-300" />
                                <p className="text-sm text-slate-400">ยังไม่มีรายการ</p>
                            </div>
                        ) : (
                            history.map(item => (
                                <div key={item.id} className="bg-white border border-slate-100 rounded-2xl p-4 shadow-sm">
                                    <div className="flex items-start justify-between gap-2 mb-2">
                                        <div className="font-black text-slate-800 text-[13px]">{item.name} · {item.phone}</div>
                                        <span className="text-[10px] text-slate-400 whitespace-nowrap flex-shrink-0">
                                            {(item.created_at || '').replace('T', ' ').slice(0, 16)}
                                        </span>
                                    </div>
                                    <p className="text-[12px] text-slate-500 leading-relaxed">{item.description}</p>
                                    {Array.isArray(item.attachments) && item.attachments.length > 0 && (
                                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                                            {item.attachments.map((a, idx) => (
                                                <a key={idx}
                                                    href={api.support.download(selectedProject, item.id, a.filename)}
                                                    target="_blank" rel="noreferrer"
                                                    className="flex items-center gap-1 px-2.5 py-1 rounded-xl border border-slate-100 bg-slate-50 text-[10px] text-slate-500 hover:text-amber-600 hover:border-amber-200 transition-colors">
                                                    <Paperclip size={9} />{a.filename}
                                                </a>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default MobileSupport;