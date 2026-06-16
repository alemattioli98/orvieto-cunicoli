import React from 'react';

const TUNNEL_MAP_URL = '/tunnel-map.png';

export default function TunnelMiniMap({ panoramas = [], currentPanorama, onSelect }) {
  const placed = panoramas.filter(p => p.tunnel_x != null && p.tunnel_y != null);
  const byId = Object.fromEntries(placed.map(p => [p.id, p]));
  const currentConns = new Set(currentPanorama?.connections || []);

  // unique edges
  const edges = [];
  const seen = new Set();
  placed.forEach(p => {
    (p.connections || []).forEach(cid => {
      const key = [p.id, cid].sort().join('|');
      const t = byId[cid];
      if (!seen.has(key) && t) { seen.add(key); edges.push({ key, a: p, b: t }); }
    });
  });

  return (
    <div className="relative w-full rounded-xl overflow-hidden border border-white/10 bg-white">
      <img src={TUNNEL_MAP_URL} alt="Mappa cunicoli" className="w-full object-contain" />

      <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
        {edges.map(({ key, a, b }) => {
          const active = currentPanorama && (a.id === currentPanorama.id || b.id === currentPanorama.id);
          return (
            <line
              key={key}
              x1={a.tunnel_x} y1={a.tunnel_y} x2={b.tunnel_x} y2={b.tunnel_y}
              stroke={active ? '#3b82f6' : 'rgba(100,116,139,0.5)'}
              style={{ strokeWidth: active ? 2.2 : 1.4 }}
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
            onClick={() => onSelect?.(p)}
            title={p.title}
            className="absolute -translate-x-1/2 -translate-y-1/2 group"
            style={{ left: `${p.tunnel_x}%`, top: `${p.tunnel_y}%` }}
          >
            <span
              className={`block rounded-full border-2 border-white transition-all ${
                isCurrent
                  ? 'w-3.5 h-3.5 bg-blue-500 shadow-[0_0_0_4px_rgba(59,130,246,0.4)]'
                  : isReachable
                  ? 'w-3 h-3 bg-emerald-500 group-hover:scale-125 shadow-[0_0_0_2px_rgba(16,185,129,0.4)]'
                  : 'w-3 h-3 bg-red-500 group-hover:scale-125 shadow-[0_0_0_2px_rgba(0,0,0,0.2)]'
              }`}
            />
          </button>
        );
      })}
    </div>
  );
}