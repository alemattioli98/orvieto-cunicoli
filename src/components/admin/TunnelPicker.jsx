import React, { useRef } from 'react';
import { MapPin } from 'lucide-react';

const TUNNEL_MAP_URL = '/tunnel-map.png';

export default function TunnelPicker({ x, y, currentScene, otherScenes = [], onChange }) {
  const ref = useRef(null);

  const handleClick = (e) => {
    const rect = ref.current.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * 100;
    const py = ((e.clientY - rect.top) / rect.height) * 100;
    onChange({ tunnel_x: Math.round(px * 10) / 10, tunnel_y: Math.round(py * 10) / 10 });
  };

  const placed = x != null && y != null;
  const conns = new Set(currentScene?.connections || []);
  const refScenes = otherScenes.filter(s => s.tunnel_x != null && s.tunnel_y != null);

  return (
    <div className="space-y-2">
      <div
        ref={ref}
        onClick={handleClick}
        className="relative w-full rounded-xl overflow-hidden border border-border bg-white cursor-crosshair"
      >
        <img src={TUNNEL_MAP_URL} alt="Mappa cunicoli" className="w-full object-contain pointer-events-none" />

        {/* Connection lines from this scene */}
        {placed && (
          <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
            {refScenes.filter(s => conns.has(s.id)).map(s => (
              <line key={s.id} x1={x} y1={y} x2={s.tunnel_x} y2={s.tunnel_y}
                stroke="#2563eb" style={{ strokeWidth: 2 }} strokeLinecap="round" />
            ))}
          </svg>
        )}

        {/* Other scenes (reference) */}
        {refScenes.map(s => (
          <span
            key={s.id}
            title={s.title}
            className={`absolute -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full border border-white pointer-events-none ${
              conns.has(s.id) ? 'bg-blue-500' : 'bg-slate-400'
            }`}
            style={{ left: `${s.tunnel_x}%`, top: `${s.tunnel_y}%` }}
          />
        ))}

        {/* This scene */}
        {placed && (
          <span
            className="absolute -translate-x-1/2 -translate-y-full pointer-events-none"
            style={{ left: `${x}%`, top: `${y}%` }}
          >
            <MapPin className="w-6 h-6 text-red-600 fill-red-500 drop-shadow" />
          </span>
        )}
      </div>
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          {placed
            ? `Posizione: ${x}% · ${y}% · ${conns.size} ${conns.size === 1 ? 'collegamento' : 'collegamenti'}`
            : 'Non posizionata sulla mappa percorsi'}
        </span>
        {placed && (
          <button type="button" onClick={() => onChange({ tunnel_x: null, tunnel_y: null })}
            className="text-red-500 hover:text-red-600 font-medium">
            Rimuovi posizione
          </button>
        )}
      </div>
    </div>
  );
}