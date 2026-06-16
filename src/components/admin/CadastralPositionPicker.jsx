import React, { useRef } from 'react';
import { MapPin } from 'lucide-react';

/**
 * Lets the editor place this scene's position marker on the uploaded cadastral
 * plan image. Stores percent coordinates (cadastral_x / cadastral_y, 0–100) so
 * the viewer can show a "you are here" dot that moves scene by scene.
 */
export default function CadastralPositionPicker({ imageUrl, x, y, onChange }) {
  const wrapRef = useRef(null);
  const hasPos = x != null && y != null;

  const handleClick = (e) => {
    const rect = wrapRef.current.getBoundingClientRect();
    const px = Math.round(((e.clientX - rect.left) / rect.width) * 1000) / 10;
    const py = Math.round(((e.clientY - rect.top) / rect.height) * 1000) / 10;
    onChange({
      cadastral_x: Math.max(0, Math.min(100, px)),
      cadastral_y: Math.max(0, Math.min(100, py)),
    });
  };

  if (!imageUrl) {
    return (
      <div className="border-2 border-dashed border-border rounded-xl py-6 text-center text-muted-foreground text-sm">
        Carica prima la pianta catastale qui sopra per posizionare il punto.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div
        ref={wrapRef}
        onClick={handleClick}
        className="relative rounded-xl overflow-hidden border border-border cursor-crosshair bg-white select-none"
      >
        <img src={imageUrl} alt="Pianta catastale" className="w-full object-contain pointer-events-none" draggable={false} />
        {hasPos && (
          <span
            className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
            style={{ left: `${x}%`, top: `${y}%` }}
          >
            <span className="relative flex">
              <span className="animate-ping absolute inline-flex h-5 w-5 rounded-full bg-blue-500 opacity-60" />
              <span className="relative inline-flex h-5 w-5 rounded-full bg-blue-600 border-2 border-white shadow-lg items-center justify-center">
                <MapPin className="w-3 h-3 text-white" />
              </span>
            </span>
          </span>
        )}
      </div>
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">
          {hasPos ? `Posizione: ${x}% · ${y}%` : 'Clicca sulla pianta per posizionare il punto'}
        </span>
        {hasPos && (
          <button
            type="button"
            onClick={() => onChange({ cadastral_x: null, cadastral_y: null })}
            className="text-red-500 hover:text-red-600 font-medium"
          >
            Rimuovi punto
          </button>
        )}
      </div>
    </div>
  );
}
