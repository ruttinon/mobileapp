import React, { useState, useEffect, useMemo } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { useApp } from '../../../../context/AppContext';
import { useDialog } from '../../../../context/DialogContext';
import { getApiBase, api } from 'services/api';
import { authFetch } from '../../../../services/authFetch';
import {
    CreditCard, History, CheckCircle2, AlertCircle, QrCode,
    ChevronRight, Receipt, Upload, X, Loader2, Shield, Zap
} from 'lucide-react';

const MobileBilling = () => {
    const { selectedProject, devices = [], readingsByDevice = {}, billingSummary = {}, t: tFn } = useApp() || {};
    const { showAlert } = useDialog() || {};
    const t = tFn || (k => k);

    const [activeTab, setActiveTab] = useState('pay');
    const [invoices, setInvoices] = useState([]);
    const [payments, setPayments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [tariffRate, setTariffRate] = useState(5.0);
    const [promptPayPhone, setPromptPayPhone] = useState('0812345678');
    const [selectedInvoice, setSelectedInvoice] = useState(null);
    const [slip, setSlip] = useState(null);
    const [previewSlip, setPreviewSlip] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [toast, setToast] = useState(null);

    const usageStats = useMemo(() => {
        const summaryKwh = billingSummary?.month_units != null ? Number(billingSummary.month_units) : null;
        const summaryCost = billingSummary?.month_money != null ? Number(billingSummary.month_money) : null;
        if (summaryKwh != null || summaryCost != null) {
            const kwh = Number.isFinite(summaryKwh) ? summaryKwh : 0;
            const cost = Number.isFinite(summaryCost) ? summaryCost : (kwh * tariffRate);
            return { kwh, cost, tariff: tariffRate };
        }
        let totalKwh = 0;
        (devices || []).forEach(d => {
            const r = readingsByDevice[String(d.id)] || {};
            totalKwh += Number(r.ActiveEnergy_kWh) || Number(r.TotalEnergy_kWh) || Number(r.ActiveEnergy_Import) || 0;
        });
        return { kwh: totalKwh, cost: totalKwh * tariffRate, tariff: tariffRate };
    }, [devices, readingsByDevice, billingSummary, tariffRate]);

    useEffect(() => {
        fetchData();
        const iv = setInterval(fetchPayments, 10000);
        return () => clearInterval(iv);
    }, [selectedProject]);

    const fetchPayments = async () => {
        if (!selectedProject) return;
        try {
            const res = await api.billing.getPayments(selectedProject);
            if (res) setPayments(Array.isArray(res) ? res : (res.data || []));
        } catch {}
    };

    const fetchData = async () => {
        if (!selectedProject) return;
        setLoading(true);
        try {
            const API = getApiBase();
            try {
                const cfg = await api.billing.getConfig(selectedProject);
                if (cfg?.price_per_unit) setTariffRate(Number(cfg.price_per_unit));
                if (cfg?.promptpay_phone) setPromptPayPhone(cfg.promptpay_phone);
            } catch {}
            try {
                const r = await authFetch(`${API}/billing/invoices?project_id=${selectedProject}`);
                if (r.ok) { const d = await r.json(); setInvoices(Array.isArray(d) ? d : (d.data || [])); }
            } catch {}
            await fetchPayments();
        } finally { setLoading(false); }
    };

    const handleFileChange = e => {
        const file = e.target.files[0];
        if (!file) return;
        setSlip(file);
        const reader = new FileReader();
        reader.onloadend = () => setPreviewSlip(reader.result);
        reader.readAsDataURL(file);
    };

    const handleSubmitPayment = async () => {
        if (!selectedInvoice) return showToast('error', 'กรุณาเลือกบิลที่ต้องการชำระ');
        if (!slip) return showToast('error', 'กรุณาแนบหลักฐานการชำระเงิน');
        if (!['image/jpeg', 'image/png', 'image/jpg', 'image/webp'].includes(slip.type))
            return showToast('error', 'กรุณาอัปโหลดไฟล์รูปภาพ (JPG, PNG, WEBP)');
        if (slip.size > 5 * 1024 * 1024) return showToast('error', 'ขนาดไฟล์ต้องไม่เกิน 5MB');
        setIsSubmitting(true);
        try {
            const fd = new FormData();
            fd.append('invoice_id', selectedInvoice.id);
            fd.append('project_id', selectedProject);
            fd.append('slip', slip);
            const res = await api.billing.uploadSlip(fd);
            if (!res) throw new Error();
            showToast('success', 'ส่งหลักฐานเรียบร้อย! รอแอดมินตรวจสอบ');
            fetchData();
            setSelectedInvoice(null); setSlip(null); setPreviewSlip(null);
            setActiveTab('history');
        } catch { showToast('error', 'เกิดข้อผิดพลาด กรุณาลองใหม่'); }
        finally { setIsSubmitting(false); }
    };

    const showToast = (type, message) => {
        setToast({ type, message });
        setTimeout(() => setToast(null), 4000);
    };

    const StatusBadge = ({ status }) => {
        const map = {
            paid:     { cls: 'bg-emerald-50 text-emerald-600 border-emerald-200', icon: CheckCircle2, label: t('verified') },
            pending:  { cls: 'bg-amber-50 text-amber-600 border-amber-200', icon: Loader2, label: t('reviewing') },
            unpaid:   { cls: 'bg-slate-100 text-slate-500 border-slate-200', icon: AlertCircle, label: t('due_short') },
            rejected: { cls: 'bg-red-50 text-red-500 border-red-200', icon: X, label: t('rejected') },
        };
        const c = map[status?.toLowerCase()] || map.unpaid;
        const Icon = c.icon;
        return (
            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] font-black uppercase tracking-wide ${c.cls}`}>
                <Icon size={9} className={status === 'pending' ? 'animate-spin' : ''} />
                {c.label}
            </span>
        );
    };

    const unpaidInvoices = invoices.filter(i => i.status === 'unpaid');

    return (
        <div className="flex flex-col h-full min-h-0 overflow-hidden font-rajdhani">

            {/* Toast */}
            {toast && (
                <div className={`toast-enter fixed top-4 inset-x-4 z-50 flex items-center gap-3 px-4 py-3.5 rounded-2xl border shadow-xl ${
                    toast.type === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-red-50 border-red-200 text-red-600'
                }`}>
                    {toast.type === 'success' ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
                    <span className="text-sm font-bold flex-1">{toast.message}</span>
                    <button onClick={() => setToast(null)}><X size={16} className="opacity-50" /></button>
                </div>
            )}

            {/* ── HEADER CARD ── */}
            <div className="flex-none px-4 pt-5 pb-3 space-y-4">
                {/* Title */}
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-600 flex items-center justify-center shadow-md shadow-amber-300/30">
                        <Receipt size={18} className="text-white" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-black tracking-tight text-slate-900 leading-none">{t('billing')}</h1>
                        <div className="flex items-center gap-1.5 mt-0.5">
                            <Shield size={10} className="text-emerald-500" />
                            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Utility Payment</span>
                        </div>
                    </div>
                </div>

                {/* Usage Card — premium white & gold */}
                <div className="relative bg-white rounded-3xl p-5 overflow-hidden border border-amber-100"
                    style={{boxShadow: '0 8px 32px -12px rgba(212,175,55,0.25), 0 4px 14px -8px rgba(0,0,0,0.08)'}}>
                    <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-amber-200/30 blur-3xl pointer-events-none" />
                    <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-amber-400/40 to-transparent" />

                    <div className="flex items-start justify-between mb-4 relative">
                        <div className="flex items-center gap-2">
                            <Zap size={14} className="text-amber-600" />
                            <span className="text-[11px] text-amber-700/80 font-bold uppercase tracking-widest">{t('current_cycle')}</span>
                        </div>
                        <span className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[9px] text-emerald-700 font-black uppercase">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse inline-block" />
                            Live
                        </span>
                    </div>

                    <div className="mb-1 relative">
                        <span className="text-[42px] font-black text-slate-900 leading-none tracking-tight font-dmm">
                            ฿{usageStats.cost.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                        </span>
                    </div>
                    <p className="text-slate-500 text-xs mb-5">{usageStats.kwh.toFixed(1)} kWh · {t('estimated_cost_based_on')}</p>

                    <div className="grid grid-cols-2 gap-2.5">
                        {[
                            { label: t('tariff_rate'), value: `฿${usageStats.tariff}/kWh`, accent: false },
                            { label: t('projected'), value: `฿${(usageStats.cost * 1.2).toFixed(0)}`, accent: true },
                        ].map((s, i) => (
                            <div key={i} className="bg-amber-50/40 border border-amber-100 rounded-2xl px-3 py-2.5">
                                <div className="text-[10px] text-amber-700/80 mb-1">{s.label}</div>
                                <div className={`text-[17px] font-black ${s.accent ? 'text-amber-700' : 'text-slate-800'}`}>{s.value}</div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Tabs */}
                <div className="flex bg-slate-100 rounded-2xl p-1">
                    {[
                        { id: 'pay', label: t('pay_now'), icon: QrCode },
                        { id: 'history', label: t('history'), icon: History },
                    ].map(tab => {
                        const Icon = tab.icon;
                        return (
                            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-[13px] font-black transition-all duration-200 ${
                                    activeTab === tab.id
                                        ? 'bg-white text-slate-900 shadow-sm'
                                        : 'text-slate-400 hover:text-slate-600'
                                }`}>
                                <Icon size={14} />{tab.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* ── SCROLLABLE CONTENT ── */}
            <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-32 space-y-3" style={{ overscrollBehaviorY: 'contain', WebkitOverflowScrolling: 'touch' }}>
                {loading ? (
                    <div className="flex flex-col items-center justify-center py-20 gap-3">
                        <div className="w-8 h-8 rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
                        <span className="text-xs text-slate-400 uppercase tracking-widest">{t('loading_billing_data')}</span>
                    </div>
                ) : activeTab === 'pay' ? (
                    <>
                        <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest pt-1">{t('outstanding_invoices')}</div>
                        {unpaidInvoices.length === 0 ? (
                            <div className="flex flex-col items-center py-14 gap-3 border-2 border-dashed border-slate-200 rounded-3xl">
                                <div className="w-14 h-14 rounded-full bg-emerald-50 flex items-center justify-center">
                                    <CheckCircle2 size={28} className="text-emerald-500" />
                                </div>
                                <div className="text-center">
                                    <p className="font-bold text-slate-700">{t('all_caught_up')}</p>
                                    <p className="text-xs text-slate-400 mt-1">{t('no_pending_invoices')}</p>
                                </div>
                            </div>
                        ) : (
                            unpaidInvoices.map(inv => {
                                const isSelected = selectedInvoice?.id === inv.id;
                                return (
                                    <div key={inv.id}
                                        className={`bg-white rounded-3xl border transition-all duration-300 overflow-hidden ${
                                            isSelected
                                                ? 'border-amber-300 shadow-lg shadow-amber-100'
                                                : 'border-slate-100 shadow-sm'
                                        }`}>
                                        {/* Invoice header */}
                                        <button className="w-full text-left p-4" onClick={() => setSelectedInvoice(isSelected ? null : inv)}>
                                            <div className="flex justify-between items-start">
                                                <div>
                                                    <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">{inv.invoice_number}</div>
                                                    <div className="text-2xl font-black text-slate-900">฿{Number(inv.amount).toLocaleString()}</div>
                                                    <div className="text-xs text-slate-400 mt-1">{t('due')}: {new Date(inv.due_date).toLocaleDateString()}</div>
                                                </div>
                                                <div className="flex flex-col items-end gap-2">
                                                    <StatusBadge status={inv.status} />
                                                    <ChevronRight size={16} className={`text-slate-300 transition-transform duration-200 ${isSelected ? 'rotate-90' : ''}`} />
                                                </div>
                                            </div>
                                        </button>

                                        {/* Expanded payment area */}
                                        {isSelected && (
                                            <div className="px-4 pb-4 space-y-3 border-t border-slate-100">
                                                {!previewSlip ? (
                                                    <>
                                                        {/* QR */}
                                                        <div className="flex flex-col items-center gap-3 bg-slate-50 rounded-2xl p-4 mt-3">
                                                            <div className="bg-white p-3 rounded-2xl shadow-sm border border-slate-100">
                                                                <QRCodeCanvas
                                                                    value={`00020101011129370016A00000067701011101130066${promptPayPhone}5303764540${Number(inv.amount).toFixed(2).replace('.', '')}5802TH6304`}
                                                                    size={156}
                                                                    level="M"
                                                                    imageSettings={{
                                                                        src: "https://upload.wikimedia.org/wikipedia/commons/c/c5/PromptPay-logo.png",
                                                                        height: 24, width: 24, excavate: true
                                                                    }}
                                                                />
                                                            </div>
                                                            <p className="text-[11px] text-slate-400 text-center">สแกนเพื่อชำระผ่าน PromptPay</p>
                                                        </div>
                                                        {/* Upload button */}
                                                        <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" id={`slip-${inv.id}`} />
                                                        <label htmlFor={`slip-${inv.id}`}
                                                            className="flex items-center justify-center gap-2 w-full py-3.5 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 text-slate-600 font-bold text-sm cursor-pointer hover:border-amber-300 hover:bg-amber-50/30 transition-all">
                                                            <Upload size={16} className="text-amber-500" />
                                                            {t('upload_payment_slip')}
                                                        </label>
                                                    </>
                                                ) : (
                                                    <div className="space-y-3 mt-3">
                                                        <div className="relative rounded-2xl overflow-hidden border border-slate-200">
                                                            <img src={previewSlip} alt="Slip" className="w-full h-48 object-cover" />
                                                            <button onClick={() => { setSlip(null); setPreviewSlip(null); }}
                                                                className="absolute top-2 right-2 w-8 h-8 bg-black/50 text-white rounded-full flex items-center justify-center backdrop-blur-sm">
                                                                <X size={14} />
                                                            </button>
                                                        </div>
                                                        <button onClick={handleSubmitPayment} disabled={isSubmitting}
                                                            className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-500 text-white font-black text-[14px] shadow-lg shadow-amber-300/30 active:scale-[0.98] transition-all disabled:opacity-60 flex items-center justify-center gap-2">
                                                            {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                                                            {t('confirm_payment')}
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </>
                ) : (
                    <>
                        <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest pt-1">{t('payment_history')}</div>
                        {payments.length === 0 ? (
                            <div className="flex flex-col items-center py-14 gap-3 border-2 border-dashed border-slate-200 rounded-3xl">
                                <History size={32} className="text-slate-300" />
                                <p className="text-sm text-slate-400">{t('no_payment_history')}</p>
                            </div>
                        ) : (
                            payments.map((pay, idx) => (
                                <div key={idx} className="bg-white border border-slate-100 rounded-2xl p-4 flex items-center justify-between shadow-sm">
                                    <div className="flex items-center gap-3">
                                        <div className={`w-10 h-10 rounded-2xl flex items-center justify-center ${
                                            ['verified','paid'].includes(pay.status) ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-500'
                                        }`}>
                                            {['verified','paid'].includes(pay.status)
                                                ? <CheckCircle2 size={18} />
                                                : <Loader2 size={18} className={pay.status === 'pending' ? 'animate-spin' : ''} />
                                            }
                                        </div>
                                        <div>
                                            <div className="font-black text-slate-800">฿{Number(pay.amount).toLocaleString()}</div>
                                            <div className="text-[10px] text-slate-400 mt-0.5">{new Date(pay.created_at || pay.payment_date).toLocaleDateString()}</div>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <StatusBadge status={['verified'].includes(pay.status) ? 'paid' : pay.status} />
                                        <div className="text-[10px] text-slate-400 mt-1">{pay.invoice_number}</div>
                                    </div>
                                </div>
                            ))
                        )}
                    </>
                )}
            </div>
        </div>
    );
};

export default MobileBilling;
