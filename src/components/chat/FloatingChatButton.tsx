import { useState } from 'react';
import { MessageSquareHeart, X } from 'lucide-react';
import { AiHealthGuide } from './AiHealthGuide';
import { useApp } from '../../context/AppContext';

export function FloatingChatButton() {
  const { page } = useApp();
  const [open, setOpen] = useState(false);

  if (page === 'guide' || page === 'emergency') return null;

  return (
    <div className="fixed bottom-20 md:bottom-6 right-4 z-40 no-print">
      {open ? (
        <div className="w-[92vw] max-w-md max-h-[82vh] flex flex-col bg-surface rounded-2xl border border-borderSoft shadow-2xl overflow-hidden">
          <div className="px-4 py-3 bg-nav text-on-dark flex items-center justify-between">
            <span className="font-bold text-sm flex items-center gap-2">
              <MessageSquareHeart className="w-4 h-4 text-care-bright" /> AI Health Guide
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close AI Health Guide"
              className="p-1 rounded-lg hover:bg-nav-hover cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-4 overflow-y-auto flex-1">
            <AiHealthGuide compact onCloseCompact={() => setOpen(false)} />
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open AI Health Guide"
          className="flex items-center gap-2 px-4 py-3 rounded-full bg-care hover:bg-care-dark text-on-dark font-bold text-xs shadow-xl cursor-pointer"
        >
          <MessageSquareHeart className="w-4 h-4" />
          <span className="hidden sm:inline">AI Symptom Guide</span>
        </button>
      )}
    </div>
  );
}
