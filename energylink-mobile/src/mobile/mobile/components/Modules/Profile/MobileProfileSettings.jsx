import React, { useEffect, useState, useRef } from 'react';
import {
    User, Phone, Mail, Save, Camera, LogOut,
    Bell, Globe, MessageCircle, QrCode, X,
    ChevronRight, Shield, Trash2
} from 'lucide-react';
import { useApp } from '../../../../context/AppContext';
import { useDialog } from '../../../../context/DialogContext';
import { getApiBase } from 'services/api';
import { authFetch } from '../../../../services/authFetch';

/* ── small toggle component ── */
const Toggle = ({ checked, onChange }) => (
    <button
        onClick={() => onChange(!checked)}
        className={`relative w-11 h-6 rounded-full transition-colors duration-200 flex-shrink-0 ${checked ? 'bg-amber-400' : 'bg-slate-200'}`}
    >
        <div className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full shadow-sm transition-transform duration-200 ${checked ? 'translate-x-5' : 'translate-x-0'}`} />
    </button>
);

const MobileProfileSettings = () => {
    const { t, setLanguage, language, selectedProject } = useApp();
    const { showAlert, showConfirm } = useDialog();
    const [loading, setLoading] = useState(false);
    const [saved, setSaved] = useState(false);
    const [profile, setProfile] = useState({
        displayName: '',
        phone: '',
        email: '',
        avatar: null,
        notifications: { email: true, push: true, line: false },
        language: 'th',
        projectId: null
    });
    const [lineInfo, setLineInfo] = useState(null);
    const [showQr, setShowQr] = useState(false);
    const fileInputRef = useRef(null);

    useEffect(() => { loadProfile(); }, [selectedProject]);

    const loadProfile = async () => {
        const saved = localStorage.getItem('user_profile_settings');
        if (saved) {
            setProfile(JSON.parse(saved));
        } else {
            setProfile({
                displayName: 'Admin User', phone: '081-234-5678',
                email: 'admin@energylink.co.th', avatar: null,
                notifications: { email: true, push: true, line: false },
                language: 'th', projectId: null
            });
        }
        try {
            const apiBase = getApiBase();
            const projectId = typeof selectedProject === 'object' ? selectedProject.id : selectedProject;
            const query = projectId ? `?project_id=${projectId}` : '';
            const res = await authFetch(`${apiBase}/user/profile${query}`);
            if (res.ok) {
                const data = await res.json();
                setProfile(prev => {
                    const next = {
                        ...prev,
                        displayName: data.display_name || prev.displayName,
                        email: data.email || prev.email,
                        phone: data.phone || prev.phone,
                        avatar: data.avatar || prev.avatar,
                        notifications: { ...prev.notifications, ...(data.notifications || {}) },
                        projectId: projectId || data.project_id || prev.projectId
                    };
                    localStorage.setItem('user_profile_settings', JSON.stringify(next));
                    return next;
                });
            }
        } catch {}
    };

    const handleSave = async () => {
        setLoading(true);
        try {
            const apiBase = getApiBase();
            const projectId = typeof selectedProject === 'object' ? selectedProject.id : selectedProject;
            await authFetch(`${apiBase}/user/profile`, {
                method: 'POST',
                body: JSON.stringify({
                    display_name: profile.displayName, email: profile.email,
                    phone: profile.phone, notifications: profile.notifications,
                    project_id: projectId || profile.projectId, avatar: profile.avatar
                })
            });
            localStorage.setItem('user_profile_settings', JSON.stringify(profile));
            localStorage.setItem('display_name', profile.displayName || '');
            sessionStorage.setItem('display_name', profile.displayName || '');
            localStorage.setItem('app_language', profile.language || language);
            setSaved(true);
            setTimeout(() => setSaved(false), 2500);
        } catch (e) {
            showAlert('ผิดพลาด', 'เกิดข้อผิดพลาดในการบันทึก: ' + e.message);
        } finally { setLoading(false); }
    };

    const handleAvatarChange = e => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onloadend = () => setProfile(p => ({ ...p, avatar: reader.result }));
        reader.readAsDataURL(file);
    };

    const handleLogout = async () => {
        const ok = await showConfirm('ยืนยัน', 'คุณต้องการออกจากระบบใช่หรือไม่?');
        if (!ok) return;
        try { await authFetch(`${getApiBase()}/logout`, { method: 'POST' }); } catch {}
        sessionStorage.clear();
        ['selectedProject','selectedDevice','user_profile_settings'].forEach(k => localStorage.removeItem(k));
        window.location.href = '/login';
    };

    const handleDeleteAccount = async () => {
        const ok = await showConfirm('ลบบัญชีผู้ใช้', 'การดำเนินการนี้ไม่สามารถย้อนกลับได้ ต้องการดำเนินการต่อหรือไม่?');
        if (!ok) return;
        try {
            await authFetch(`${getApiBase()}/user/request_deletion`, { method: 'POST' });
            await showAlert('ส่งคำขอสำเร็จ', 'ข้อมูลจะถูกลบภายใน 30 วัน');
            window.location.href = '/login';
        } catch {
            await showAlert('ขออภัย', 'โปรดติดต่อ support@energylink.io');
        }
    };

    const getProjectId = () =>
        profile.projectId ||
        localStorage.getItem('last_selected_project') ||
        localStorage.getItem('selected_project');

    const handleAddLine = async () => {
        setLoading(true);
        try {
            const pid = getProjectId();
            let link = lineInfo?.add_friend_link || lineInfo?.deep_link;
            if (!link && pid) {
                const res = await authFetch(`${getApiBase()}/line/link_info?project_id=${pid}`);
                if (res.ok) { const d = await res.json(); setLineInfo(d); link = d.add_friend_link || d.deep_link; }
            }
            window.location.href = link || 'https://line.me/R/ti/p/@585vtsqe';
        } catch { window.location.href = 'https://line.me/R/ti/p/@585vtsqe'; }
        finally { setLoading(false); }
    };

    const handleShowQr = async () => {
        if (showQr) { setShowQr(false); return; }
        setLoading(true);
        try {
            if (!lineInfo) {
                const pid = getProjectId();
                try {
                    const res = await authFetch(`${getApiBase()}/line/link_info?project_id=${pid || 'default'}`);
                    if (res.ok) setLineInfo(await res.json());
                } catch {}
                if (!lineInfo) {
                    const fb = 'https://line.me/R/ti/p/@585vtsqe';
                    setLineInfo({ basic_id: '@585vtsqe', bot_name: 'EnergyLink Bot', add_friend_link: fb, qr_url: `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(fb)}` });
                }
            }
            setShowQr(true);
        } finally { setLoading(false); }
    };

    /* ── shared input style ── */
    const inputCls = "w-full bg-slate-50 border border-slate-200 rounded-2xl pl-10 pr-4 py-3.5 text-[14px] font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 transition-all";

    return (
        /* KEY FIX: flex flex-col h-full overflow-hidden — children get the scroll */
        <div className="flex flex-col h-full overflow-hidden font-rajdhani">

            {/* ── SCROLLABLE BODY ── */}
            <div className="flex-1 overflow-y-auto pb-32">

                {/* ══════ PROFILE HERO ══════ */}
                <div className="relative bg-gradient-to-b from-slate-900 to-slate-800 pt-8 pb-10 px-4 overflow-hidden">
                    {/* glow */}
                    <div className="absolute -top-16 left-1/2 -translate-x-1/2 w-64 h-64 rounded-full bg-amber-400/10 blur-3xl pointer-events-none" />
                    <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-amber-400/30 to-transparent" />

                    <div className="flex flex-col items-center relative">
                        {/* Avatar */}
                        <div className="relative mb-4">
                            <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-amber-400 to-yellow-600 p-[3px] shadow-xl shadow-amber-500/20">
                                <div className="w-full h-full rounded-[21px] bg-slate-800 overflow-hidden flex items-center justify-center">
                                    {profile.avatar
                                        ? <img src={profile.avatar} alt="Avatar" className="w-full h-full object-cover" />
                                        : <User size={36} className="text-slate-500" />
                                    }
                                </div>
                            </div>
                            <button
                                onClick={() => fileInputRef.current?.click()}
                                className="absolute -bottom-2 -right-2 w-8 h-8 rounded-xl bg-amber-400 flex items-center justify-center shadow-lg border-2 border-slate-900 active:scale-90 transition-all">
                                <Camera size={13} className="text-slate-900" strokeWidth={2.5} />
                            </button>
                            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
                        </div>

                        <div className="text-[20px] font-black text-white tracking-tight">{profile.displayName || 'User'}</div>
                        <div className="text-[12px] text-slate-400 mt-0.5">{profile.email || '—'}</div>

                        {/* status pill */}
                        <div className="flex items-center gap-1.5 mt-3 px-3 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/20">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">Active Session</span>
                        </div>
                    </div>
                </div>

                <div className="px-4 pt-5 space-y-4">

                    {/* ══════ PERSONAL INFO ══════ */}
                    <div className="bg-white border border-slate-100 rounded-3xl overflow-hidden shadow-sm">
                        <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-slate-100">
                            <div className="w-7 h-7 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center">
                                <User size={13} className="text-amber-600" />
                            </div>
                            <span className="text-[13px] font-black text-slate-700 uppercase tracking-wider">{t('personal_info')}</span>
                        </div>
                        <div className="p-4 space-y-3">
                            {[
                                { icon: User,  label: t('full_name'),     key: 'displayName', type: 'text' },
                                { icon: Phone, label: t('phone_number'),  key: 'phone',        type: 'tel' },
                                { icon: Mail,  label: t('email'),         key: 'email',        type: 'email' },
                            ].map(f => {
                                const Icon = f.icon;
                                return (
                                    <div key={f.key} className="relative">
                                        <Icon size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-amber-500 pointer-events-none" />
                                        <input
                                            type={f.type} placeholder={f.label}
                                            value={profile[f.key] || ''}
                                            onChange={e => setProfile(p => ({ ...p, [f.key]: e.target.value }))}
                                            className={inputCls}
                                        />
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* ══════ NOTIFICATIONS & LANGUAGE ══════ */}
                    <div className="bg-white border border-slate-100 rounded-3xl overflow-hidden shadow-sm">
                        <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-slate-100">
                            <div className="w-7 h-7 rounded-xl bg-violet-50 border border-violet-100 flex items-center justify-center">
                                <Bell size={13} className="text-violet-600" />
                            </div>
                            <span className="text-[13px] font-black text-slate-700 uppercase tracking-wider">{t('notify_and_app')}</span>
                        </div>
                        <div className="divide-y divide-slate-100">
                            {[
                                { icon: Mail, label: t('email_notify'), key: 'email' },
                                { icon: Bell, label: t('push_notify'),  key: 'push' },
                            ].map(item => {
                                const Icon = item.icon;
                                return (
                                    <div key={item.key} className="flex items-center justify-between px-4 py-3.5">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center">
                                                <Icon size={14} className="text-slate-500" />
                                            </div>
                                            <span className="text-[14px] font-semibold text-slate-700">{item.label}</span>
                                        </div>
                                        <Toggle
                                            checked={profile.notifications[item.key]}
                                            onChange={v => setProfile(p => ({ ...p, notifications: { ...p.notifications, [item.key]: v } }))}
                                        />
                                    </div>
                                );
                            })}
                            {/* Language */}
                            <div className="px-4 py-3.5">
                                <div className="flex items-center gap-3 mb-2.5">
                                    <div className="w-8 h-8 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center">
                                        <Globe size={14} className="text-slate-500" />
                                    </div>
                                    <span className="text-[14px] font-semibold text-slate-700">Language</span>
                                </div>
                                <div className="flex gap-2">
                                    {[{ value: 'th', label: 'ภาษาไทย' }, { value: 'en', label: 'English' }].map(opt => (
                                        <button key={opt.value}
                                            onClick={() => { setLanguage(opt.value); setProfile(p => ({ ...p, language: opt.value })); }}
                                            className={`flex-1 py-2.5 rounded-2xl text-[12px] font-black transition-all ${
                                                (profile.language || language) === opt.value
                                                    ? 'bg-amber-400 text-white shadow-md shadow-amber-300/30'
                                                    : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                                            }`}>
                                            {opt.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ══════ LINE INTEGRATION ══════ */}
                    <div className="bg-white border border-slate-100 rounded-3xl overflow-hidden shadow-sm">
                        <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-slate-100">
                            <div className="w-7 h-7 rounded-xl bg-green-50 border border-green-100 flex items-center justify-center">
                                <MessageCircle size={13} className="text-green-600" />
                            </div>
                            <span className="text-[13px] font-black text-slate-700 uppercase tracking-wider">LINE Integration</span>
                        </div>
                        <div className="p-4 space-y-3">
                            <p className="text-[12px] text-slate-400 leading-relaxed">
                                เชื่อมต่อกับ LINE Official Account เพื่อรับการแจ้งเตือนและสอบถามข้อมูลผ่าน AI
                            </p>
                            <div className="grid grid-cols-2 gap-2.5">
                                <button onClick={handleAddLine}
                                    className="py-3.5 rounded-2xl bg-[#06C755] text-white font-black text-[13px] flex flex-col items-center gap-1.5 shadow-md shadow-green-500/20 active:scale-95 transition-all">
                                    <MessageCircle size={20} />
                                    <span>Add Friend</span>
                                </button>
                                <button onClick={handleShowQr}
                                    className="py-3.5 rounded-2xl bg-slate-100 text-slate-700 font-black text-[13px] flex flex-col items-center gap-1.5 border border-slate-200 active:scale-95 transition-all">
                                    <QrCode size={20} />
                                    <span>QR Code</span>
                                </button>
                            </div>
                            {showQr && lineInfo && (
                                <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 flex flex-col items-center gap-3">
                                    <div className="flex w-full justify-end">
                                        <button onClick={() => setShowQr(false)} className="w-7 h-7 rounded-xl bg-slate-200 flex items-center justify-center">
                                            <X size={13} className="text-slate-500" />
                                        </button>
                                    </div>
                                    <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-sm">
                                        <img src={lineInfo.qr_url} alt="LINE QR" className="w-44 h-44 object-contain" />
                                    </div>
                                    <div className="text-center">
                                        <p className="text-[13px] font-bold text-slate-700">สแกนเพื่อเพิ่มเพื่อน</p>
                                        <p className="text-[11px] text-slate-400 mt-0.5">Bot ID: {lineInfo.basic_id}</p>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* ══════ SAVE BUTTON ══════ */}
                    <button onClick={handleSave} disabled={loading}
                        className={`w-full py-4 rounded-3xl font-black text-[15px] flex items-center justify-center gap-2 transition-all active:scale-[0.98] shadow-lg ${
                            saved
                                ? 'bg-emerald-500 text-white shadow-emerald-300/30'
                                : 'bg-gradient-to-r from-amber-400 to-yellow-500 text-white shadow-amber-300/30'
                        } disabled:opacity-60`}>
                        {loading ? (
                            <div className="w-5 h-5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                        ) : saved ? (
                            <><span className="text-lg">✓</span> บันทึกแล้ว!</>
                        ) : (
                            <><Save size={17} /> {t('save_changes')}</>
                        )}
                    </button>

                    {/* ══════ DANGER ZONE ══════ */}
                    <div className="bg-white border border-slate-100 rounded-3xl overflow-hidden shadow-sm">
                        <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-slate-100">
                            <div className="w-7 h-7 rounded-xl bg-red-50 border border-red-100 flex items-center justify-center">
                                <Shield size={13} className="text-red-500" />
                            </div>
                            <span className="text-[13px] font-black text-slate-700 uppercase tracking-wider">Account</span>
                        </div>
                        <div className="divide-y divide-slate-100">
                            {/* Logout */}
                            <button onClick={handleLogout}
                                className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-red-50/50 transition-colors group active:scale-[0.98]">
                                <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-xl bg-red-50 border border-red-100 flex items-center justify-center">
                                        <LogOut size={14} className="text-red-500" />
                                    </div>
                                    <span className="text-[14px] font-bold text-red-500">{t('logout')}</span>
                                </div>
                                <ChevronRight size={15} className="text-slate-300 group-hover:text-red-300" />
                            </button>
                            {/* Delete account */}
                            <button onClick={handleDeleteAccount}
                                className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-red-50/30 transition-colors group active:scale-[0.98]">
                                <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center">
                                        <Trash2 size={14} className="text-slate-400" />
                                    </div>
                                    <span className="text-[14px] font-medium text-slate-400">Delete Account</span>
                                </div>
                                <ChevronRight size={15} className="text-slate-200 group-hover:text-slate-300" />
                            </button>
                        </div>
                    </div>

                    {/* ══════ FOOTER ══════ */}
                    <div className="flex flex-col items-center gap-2 pt-2 pb-4">
                        <a href="/privacy-policy.html" target="_blank" rel="noopener noreferrer"
                            className="text-[11px] text-slate-400 hover:text-amber-500 transition-colors underline underline-offset-4 decoration-slate-200">
                            Privacy Policy · นโยบายความเป็นส่วนตัว
                        </a>
                        <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 border border-slate-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            <span className="text-[9px] text-slate-400 font-mono tracking-widest uppercase">EnergyLink v3.0.1</span>
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
};

export default MobileProfileSettings;