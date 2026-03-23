import React from 'react'

export default function PaymentModal({ invoice, onClose, onSuccess }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative bg-white rounded-xl shadow-xl w-full max-w-lg p-6">
        <div className="text-lg font-bold text-slate-800">Payment</div>
        <div className="mt-2 text-slate-600">
          Invoice: <span className="font-mono">{invoice?.invoice_number || invoice?.id}</span>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50">
            Cancel
          </button>
          <button
            onClick={() => { onSuccess && onSuccess(); onClose && onClose(); }}
            className="px-4 py-2 rounded-lg bg-amber-500 text-white hover:bg-amber-600"
          >
            Mark Paid
          </button>
        </div>
      </div>
    </div>
  )
}
