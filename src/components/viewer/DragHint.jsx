import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Move } from 'lucide-react';

const SEEN_KEY = 'orvieto_drag_hint_seen';

/**
 * One-time onboarding hint shown over the panorama on a user's first visit.
 * Auto-dismisses after a few seconds or on the first interaction, and never
 * shows again (persisted in localStorage).
 */
export default function DragHint() {
  const [show, setShow] = useState(() => {
    try { return !localStorage.getItem(SEEN_KEY); } catch { return false; }
  });

  useEffect(() => {
    if (!show) return;
    const dismiss = () => {
      setShow(false);
      try { localStorage.setItem(SEEN_KEY, '1'); } catch { /* ignore */ }
    };
    const timer = setTimeout(dismiss, 4500);
    window.addEventListener('pointerdown', dismiss, { once: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pointerdown', dismiss);
    };
  }, [show]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={{ duration: 0.35 }}
          className="absolute inset-x-0 bottom-28 z-20 flex justify-center pointer-events-none"
        >
          <div className="flex items-center gap-3 px-5 py-3 rounded-full text-white text-sm font-medium glass-strong">

            <motion.div
              animate={{ x: [-5, 5, -5] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            >
              <Move className="w-5 h-5 text-blue-300" />
            </motion.div>
            <span>Trascina per guardarti intorno · doppio-click per avvicinarti</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
