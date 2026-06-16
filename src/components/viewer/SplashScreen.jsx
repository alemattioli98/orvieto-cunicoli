import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

/**
 * Preloads all panorama images and shows a splash screen until done.
 * Calls onReady() when all images are loaded.
 */
export default function SplashScreen({ panoramas, onReady }) {
  const [progress, setProgress] = useState(0);
  const [loaded, setLoaded] = useState(0);
  const total = panoramas.length;

  useEffect(() => {
    if (total === 0) { onReady(); return; }

    let done = 0;
    let firstReady = false;
    panoramas.forEach((p, idx) => {
      const img = new Image();
      img.onload = img.onerror = () => {
        done++;
        setLoaded(done);
        setProgress(Math.round((done / total) * 100));
        // Show the viewer as soon as the FIRST scene is ready;
        // remaining scenes keep loading in the background.
        if (idx === 0 && !firstReady) {
          firstReady = true;
          setTimeout(onReady, 400);
        }
      };
      img.src = p.image_url;
    });
  }, []);  // eslint-disable-line

  return (
    <AnimatePresence>
      <motion.div
        key="splash"
        initial={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.8 }}
        className="fixed inset-0 z-[100] flex flex-col items-center justify-center"
        style={{ background: 'radial-gradient(ellipse at center, #0f172a 0%, #020617 100%)' }}
      >
        {/* Logo / icon */}
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
          className="mb-10 flex flex-col items-center gap-4"
        >
          {/* 360° ring icon */}
          <div className="relative w-24 h-24">
            <svg viewBox="0 0 96 96" className="w-full h-full">
              <defs>
                <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#3b82f6" />
                  <stop offset="100%" stopColor="#8b5cf6" />
                </linearGradient>
              </defs>
              <circle cx="48" cy="48" r="44" fill="none" stroke="url(#ringGrad)" strokeWidth="4" strokeDasharray="276" strokeDashoffset="0" opacity="0.3" />
              <motion.circle
                cx="48" cy="48" r="44"
                fill="none" stroke="url(#ringGrad)" strokeWidth="4"
                strokeDasharray="276"
                initial={{ strokeDashoffset: 276 }}
                animate={{ strokeDashoffset: 0 }}
                transition={{ duration: 1.5, ease: 'easeInOut' }}
                strokeLinecap="round"
              />
              <text x="48" y="56" textAnchor="middle" fontSize="22" fontWeight="bold" fill="white" fontFamily="system-ui">360°</text>
            </svg>
          </div>
          <p className="text-white/50 text-sm tracking-[0.2em] uppercase">Tour Virtuale</p>
        </motion.div>

        {/* Progress bar */}
        <div className="w-64 flex flex-col items-center gap-3">
          <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
            <motion.div
              className="h-full rounded-full"
              style={{ background: 'linear-gradient(90deg, #3b82f6, #8b5cf6)' }}
              initial={{ width: '0%' }}
              animate={{ width: `${progress}%` }}
              transition={{ ease: 'easeOut' }}
            />
          </div>
          <motion.p
            className="text-white/40 text-xs tracking-wide"
            animate={{ opacity: [0.4, 1, 0.4] }}
            transition={{ duration: 1.5, repeat: Infinity }}
          >
            {loaded < total
              ? `Caricamento scena ${loaded + 1} di ${total}...`
              : 'Pronto!'}
          </motion.p>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}