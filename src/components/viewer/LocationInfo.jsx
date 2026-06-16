import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, MapPin } from 'lucide-react';

export default function LocationInfo({ panorama, visible, onClose }) {
  return (
    <AnimatePresence>
      {visible && panorama && (
        <motion.div
          initial={{ opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -30 }}
          className="absolute top-6 left-6 z-20 max-w-sm"
        >
          <div className="glass rounded-2xl p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                  <MapPin className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h2 className="text-white font-semibold text-lg leading-tight">{panorama.title}</h2>
                  {panorama.description && (
                    <p className="text-white/80 text-sm mt-1 leading-relaxed">{panorama.description}</p>
                  )}
                </div>
              </div>
              <button
                onClick={onClose}
                className="text-white/70 hover:text-white transition-colors flex-shrink-0 -m-1.5 p-1.5 rounded-md hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {panorama.hotspots && panorama.hotspots.length > 0 && (
              <div className="mt-4 pt-3 border-t border-white/10">
                <p className="text-white/55 text-xs uppercase tracking-wider mb-2">Continua verso</p>
                <div className="flex flex-wrap gap-2">
                  {panorama.hotspots.map((hs, i) => (
                    <span key={i} className="text-xs bg-white/15 text-white/90 px-3 py-1.5 rounded-full">
                      {hs.target_title}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}