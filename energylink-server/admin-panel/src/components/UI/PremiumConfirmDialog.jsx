import React from 'react'

export default function PremiumConfirmDialog({
  isOpen,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  onConfirm,
  onCancel,
  type = 'confirm',
  inputValue = '',
  inputPlaceholder = '',
  onInputChange
}) {
  if (!isOpen) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/30" onClick={onCancel} />
      <div className="relative bg-white rounded-xl shadow-xl w-full max-w-md p-6">
        <div className="text-lg font-bold text-slate-800">{title}</div>
        <div className="mt-2 text-slate-600 whitespace-pre-wrap">{message}</div>
        {type === 'prompt' && (
          <input
            className="mt-4 w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-400"
            placeholder={inputPlaceholder}
            value={inputValue}
            onChange={(e) => onInputChange && onInputChange(e.target.value)}
          />
        )}
        <div className="mt-6 flex justify-end gap-2">
          {cancelText && (
            <button
              onClick={onCancel}
              className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              {cancelText}
            </button>
          )}
          <button
            onClick={() => {
              if (type === 'prompt') onConfirm && onConfirm(inputValue)
              else onConfirm && onConfirm()
            }}
            className="px-4 py-2 rounded-lg bg-amber-500 text-white hover:bg-amber-600"
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  )
}
