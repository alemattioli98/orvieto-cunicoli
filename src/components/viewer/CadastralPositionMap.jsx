import React from 'react';
import { MapPin } from 'lucide-react';

/**
 * Display-only cadastral plan with a "you are here" marker for the current
 * scene. The marker position (cadastral_x / cadastral_y, percent) is authored
 * per scene in the editor, so it moves as the visitor navigates the tour.
 */
export default function CadastralPositionMap({ panorama }) {
  const url = panorama?.cadastral_map_url;
  const hasPos = panorama?.cadastral_x != null && panorama?.cadastral_y != null;

  if (!url) {
    return (
      <div className="flex items-center justify-center rounded-lg text-white/55 text-[11px] text-center px-3 h-28 bg-white/5 border border-white/10">
        Pianta catastale non disponibile per questa scena
      </div>
    );
  }

  return (
    <div className="relative rounded-lg overflow-hidden border border-white/10 bg-white">
      <img src={url} alt="Pianta catastale" className="w-full object-contain" draggable={false} />
      {hasPos ? (
        <span
          className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          style={{ left: `${panorama.cadastral_x}%`, top: `${panorama.cadastral_y}%` }}
        >
          <span className="relative flex">
            <span className="animate-ping absolute inline-flex h-5 w-5 rounded-full bg-blue-500 opacity-60" />
            <span className="relative inline-flex h-5 w-5 rounded-full bg-blue-600 border-2 border-white shadow-lg items-center justify-center">
              <MapPin className="w-3 h-3 text-white" />
            </span>
          </span>
        </span>
      ) : (
        <div className="absolute inset-x-0 bottom-0 bg-black/55 text-white/70 text-[10px] text-center py-1">
          Posizione non impostata
        </div>
      )}
    </div>
  );
}
