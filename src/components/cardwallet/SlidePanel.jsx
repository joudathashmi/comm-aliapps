import React from 'react';
import { X } from 'lucide-react';

export default function SlidePanel({ open, onClose, title, children }) {
  return (
    <>
      {open && (
        <div className="fixed inset-0 bg-black/40 z-40 transition-opacity" onClick={onClose} />
      )}
      <div
        dir="rtl"
        className={`fixed top-0 left-0 bg-white shadow-2xl z-50 flex flex-col transition-transform duration-300 ease-in-out ${open ? 'translate-x-0' : '-translate-x-full'} w-full`}
        style={{ height: '100dvh', width: '90vw', maxWidth: '900px' }}
      >
        <div className="flex-shrink-0 flex items-center justify-between px-5 py-4 border-b bg-gray-50">
          <h2 className="text-lg font-bold text-gray-800">{title}</h2>
          <button onClick={onClose} className="p-1 hover:bg-gray-200 rounded-full transition-colors">
            <X className="w-5 h-5 text-gray-600" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </>
  );
}