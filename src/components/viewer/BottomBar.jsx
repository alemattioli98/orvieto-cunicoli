import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ZoomIn, ZoomOut, Maximize, Minimize,
  Smartphone, LayoutGrid, ChevronUp, ChevronDown, Image
} from 'lucide-react';

/**
 * Unified bottom bar: zoom, gyro, fullscreen + collapsible panorama strip
 */
export default function BottomBar({
  panoramas,
  currentId,
  onSelect,
  isFullscreen,
  onToggleFullscreen,
  gyroEnabled,
  onToggleGyro,
  onZoomIn,
  onZoomOut,
}) {
  const [stripOpen, setStripOpen] = useState(false);

  return (
    <div className="absolute bottom-0 left-0 right-0 z-30 flex flex-col items-center pointer-events-none">

      {/* Panorama strip */}
      <AnimatePresence>
        {stripOpen && (
          <motion.div
            key="strip"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.2 }}
            className="w-full pointer-events-auto glass-strong"
            style={{ borderRadius: 0, borderLeft: 'none', borderRight: 'none', borderBottom: 'none' }}
          >
            <div className="flex gap-3 px-4 py-3 overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
              {panoramas.map((p) => (
                <button
                  key={p.id}
                  onClick={() => { onSelect(p); setStripOpen(false); }}
                  className={`relative flex-shrink-0 rounded-lg overflow-hidden transition-all duration-200 ${
                    p.id === currentId
                      ? 'ring-2 ring-blue-400 scale-105'
                      : 'ring-1 ring-white/10 opacity-60 hover:opacity-100 hover:scale-105'
                  }`}
                >
                  <div className="w-24 h-16">
                    {p.thumbnail_url || p.image_url ? (
                      <img src={p.thumbnail_url || p.image_url} alt={p.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-white/10 flex items-center justify-center">
                        <Image className="w-5 h-5 text-white/30" />
                      </div>
                    )}
                  </div>
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-2 py-1">
                    <p className="text-white text-[9px] font-medium truncate">{p.title}</p>
                  </div>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Control bar */}
      <div
        className="w-full flex items-center justify-between px-4 py-2 pointer-events-auto"
        style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.75), transparent)', paddingBottom: 'max(8px, env(safe-area-inset-bottom))' }}
      >
        {/* Left: zoom */}
        <div className="flex items-center gap-1.5">
          <CtrlBtn onClick={onZoomIn} title="Zoom in"><ZoomIn className="w-4 h-4" /></CtrlBtn>
          <CtrlBtn onClick={onZoomOut} title="Zoom out"><ZoomOut className="w-4 h-4" /></CtrlBtn>
        </div>

        {/* Center: panorama toggle */}
        <button
          onClick={() => setStripOpen(v => !v)}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-white text-xs font-medium glass-pill ${stripOpen ? 'glass-pill-active' : ''}`}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          <span>{panoramas.length} scene</span>
          {stripOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
        </button>

        {/* Right: gyro + fullscreen */}
        <div className="flex items-center gap-1.5">
          <CtrlBtn onClick={onToggleGyro} title="Giroscopio" active={gyroEnabled}>
            <Smartphone className="w-4 h-4" />
          </CtrlBtn>
          <CtrlBtn onClick={onToggleFullscreen} title={isFullscreen ? 'Esci fullscreen' : 'Fullscreen'}>
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </CtrlBtn>
        </div>
      </div>
    </div>
  );
}

function CtrlBtn({ onClick, title, active, children }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`w-10 h-10 rounded-full flex items-center justify-center text-white glass-pill ${active ? 'glass-pill-active' : ''}`}
    >
      {children}
    </button>
  );
}