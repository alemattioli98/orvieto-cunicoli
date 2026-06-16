import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ExternalLink, Info } from 'lucide-react';

export default function InfoHotspotPopup({ hotspot, screenX, screenY, onClose }) {
  if (!hotspot) return null;

  const isMobile = window.innerWidth < 640;

  // On mobile: centered at bottom. On desktop: near click point.
  const style = isMobile
    ? { left: '50%', bottom: 80, transform: 'translateX(-50%)', top: 'auto' }
    : {
        left: Math.min(screenX + 16, window.innerWidth - 288),
        top: Math.max(screenY - 60, 60),
      };

  return (
    <AnimatePresence>
      <motion.div
        key="info-popup"
        initial={{ opacity: 0, scale: 0.92, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.92, y: 8 }}
        transition={{ duration: 0.16 }}
        onClick={e => e.stopPropagation()}
        className="fixed z-50 w-72 rounded-2xl overflow-hidden glass-strong"
        style={style}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2 px-4 pt-4 pb-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-amber-500/20 flex items-center justify-center flex-shrink-0">
              <Info className="w-4 h-4 text-amber-400" />
            </div>
            <span className="text-white font-semibold text-sm leading-tight">{hotspot.label}</span>
          </div>
          <button
            onClick={onClose}
            className="text-white/70 hover:text-white transition-colors flex-shrink-0 -m-1.5 p-1.5 rounded-md hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {hotspot.description && (
          <p className="text-white/85 text-xs leading-relaxed px-4 pb-3">
            {hotspot.description}
          </p>
        )}

        {hotspot.link_url && (
          <div className="px-4 pb-4">
            <a
              href={hotspot.link_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-300 hover:text-blue-200 transition-colors py-1.5 -my-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              {hotspot.link_label || 'Scopri di più'}
            </a>
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}