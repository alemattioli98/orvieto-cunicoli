import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Map, ImageOff } from 'lucide-react';

const TUNNEL_MAP_URL = '/tunnel-map.png';
// Symbols legend — placeholder until the real legend image is provided.
// Drop the uploaded file at public/tunnel-legend.png to replace the placeholder.
const LEGEND_URL = '/tunnel-legend.png';

export default function TunnelMapModal({ open, onClose, panoramas = [], currentPanorama, onSelect }) {
  const placed = panoramas.filter((p) => p.tunnel_x != null && p.tunnel_y != null);
  const byId = Object.fromEntries(placed.map((p) => [p.id, p]));
  const currentConns = new Set(currentPanorama?.connections || []);
  const [legendOk, setLegendOk] = React.useState(true);

  // unique edges
  const edges = [];
  const seen = new Set();
  placed.forEach((p) => {
    (p.connections || []).forEach((cid) => {
      const key = [p.id, cid].sort().join('|');
      const t = byId[cid];
      if (!seen.has(key) && t) { seen.add(key); edges.push({ key, a: p, b: t }); }
    });
  });

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[70] flex flex-col"
          style={{ background: 'rgba(2,6,23,0.96)', backdropFilter: 'blur(6px)' }}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3 glass-strong flex-shrink-0" style={{ borderRadius: 0, borderTop: 'none', borderLeft: 'none', borderRight: 'none' }}>
            <div className="flex items-center gap-2">
              <Map className="w-5 h-5 text-blue-400" />
              <h2 className="text-white font-semibold">Mappa dei cunicoli</h2>
              <span className="text-white/40 text-xs bg-white/5 px-2 py-0.5 rounded-full">{placed.length} punti</span>
            </div>
            <button onClick={onClose} className="text-white/50 hover:text-white transition-colors p-1" title="Chiudi (Esc)">
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body: map + legend */}
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-4 p-4 overflow-auto">
            {/* Map */}
            <div className="flex-1 min-h-0 flex items-center justify-center">
              <div className="relative max-w-full max-h-full rounded-xl overflow-hidden border border-white/10 bg-white">
                <img src={TUNNEL_MAP_URL} alt="Mappa cunicoli" className="block max-h-[78vh] w-auto object-contain" />

                <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
                  {edges.map(({ key, a, b }) => {
                    const active = currentPanorama && (a.id === currentPanorama.id || b.id === currentPanorama.id);
                    return (
                      <line
                        key={key}
                        x1={a.tunnel_x} y1={a.tunnel_y} x2={b.tunnel_x} y2={b.tunnel_y}
                        stroke={active ? '#3b82f6' : 'rgba(100,116,139,0.5)'}
                        style={{ strokeWidth: active ? 0.7 : 0.45 }}
                        strokeLinecap="round"
                      />
                    );
                  })}
                </svg>

                {placed.map((p) => {
                  const isCurrent = currentPanorama?.id === p.id;
                  const isReachable = currentConns.has(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => { onSelect?.(p); onClose(); }}
                      title={p.title}
                      className="absolute -translate-x-1/2 -translate-y-1/2 group"
                      style={{ left: `${p.tunnel_x}%`, top: `${p.tunnel_y}%` }}
                    >
                      <span
                        className={`block rounded-full border-2 border-white transition-all ${
                          isCurrent
                            ? 'w-5 h-5 bg-blue-500 shadow-[0_0_0_5px_rgba(59,130,246,0.4)]'
                            : isReachable
                            ? 'w-4 h-4 bg-emerald-500 group-hover:scale-125 shadow-[0_0_0_3px_rgba(16,185,129,0.4)]'
                            : 'w-4 h-4 bg-slate-400 group-hover:scale-125 shadow-[0_0_0_2px_rgba(0,0,0,0.25)]'
                        }`}
                      />
                      <span className="absolute left-1/2 -translate-x-1/2 mt-1 whitespace-nowrap text-[10px] text-white bg-black/70 px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity">
                        {p.title}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Legend */}
            <aside className="lg:w-72 flex-shrink-0">
              <div className="rounded-2xl glass p-4">
                <p className="text-white/70 text-xs uppercase tracking-widest font-medium mb-3">Leggenda simboli</p>
                {legendOk ? (
                  <img
                    src={LEGEND_URL}
                    alt="Leggenda simboli"
                    className="w-full rounded-lg bg-white"
                    onError={() => setLegendOk(false)}
                  />
                ) : (
                  <div className="rounded-lg border border-dashed border-white/15 bg-black/20 p-4 space-y-3">
                    <div className="flex items-center gap-2 text-white/40 text-xs">
                      <ImageOff className="w-4 h-4" />
                      Immagine leggenda non ancora caricata
                    </div>
                    <ul className="space-y-2 text-white/60 text-xs">
                      <li className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-blue-500 border border-white" /> Scena corrente</li>
                      <li className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-emerald-500 border border-white" /> Scena collegata</li>
                      <li className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-slate-400 border border-white" /> Altra scena</li>
                      <li className="flex items-center gap-2"><span className="w-5 h-0.5 bg-blue-500 inline-block" /> Collegamento attivo</li>
                    </ul>
                    <p className="text-white/25 text-[10px] leading-relaxed pt-1">
                      Sostituibile caricando <code className="text-white/40">public/tunnel-legend.png</code>.
                    </p>
                  </div>
                )}
              </div>
            </aside>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
