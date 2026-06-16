import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Map, X, ChevronUp } from 'lucide-react';

/**
 * Mini-map overlay in the bottom-left of the Viewer.
 * Shows an aerial Google Maps view with all panorama positions marked.
 * Clicking a marker navigates to that panorama.
 * When inline=true, renders without toggle (for sidebar integration).
 */
export default function MiniMap({ panoramas, currentPanorama, onSelect, inline = false }) {
  const [expanded, setExpanded] = useState(inline ? true : true);

  // Only show panoramas that have GPS coordinates
  const pinned = panoramas.filter(p => p.lat != null && p.lng != null);

  // Compute center from current panorama or average of all pinned
  const center = currentPanorama?.lat != null
    ? { lat: currentPanorama.lat, lng: currentPanorama.lng }
    : pinned.length > 0
      ? { lat: pinned.reduce((s, p) => s + p.lat, 0) / pinned.length, lng: pinned.reduce((s, p) => s + p.lng, 0) / pinned.length }
      : null;

  if (!center) return null; // nothing to show

  // Inline mode: smaller map for sidebar
  const W = inline ? 160 : 320;
  const H = inline ? 140 : 220;
  const zoom = 18;
  const base = `https://maps.googleapis.com/maps/api/staticmap`;
  // We use the embed iframe instead (no API key needed for iframe embed)
  // Use OpenStreetMap tile approach via iframe embed URL
  // Use Esri World Imagery satellite tiles via OpenLayers-free approach: Google Maps satellite embed
  const iframeSrc = `https://maps.google.com/maps?q=${center.lat},${center.lng}&z=${zoom}&t=k&output=embed&hl=it`;

  return (
    <div className={inline ? 'w-full' : 'fixed bottom-4 left-4 z-40 flex flex-col items-start gap-1'}>
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, y: inline ? 0 : 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: inline ? 0 : 20, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className={`relative overflow-hidden ${inline ? 'rounded-lg border border-white/10' : 'rounded-2xl shadow-2xl border border-white/20'}`}
            style={{ width: W, height: H }}
          >
            {/* Map iframe */}
            <iframe
              title="minimap"
              src={iframeSrc}
              width={W}
              height={H}
              style={{ border: 0, display: 'block', pointerEvents: 'none' }}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />

            {/* Panorama pins overlay */}
            <PinsOverlay
              panoramas={pinned}
              currentPanorama={currentPanorama}
              center={center}
              zoom={zoom}
              width={W}
              height={H}
              onSelect={onSelect}
            />

            {/* Gradient overlay bottom */}
            <div className="absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-black/40 to-transparent pointer-events-none" />

            {/* Label */}
            {!inline && (
              <div className="absolute top-2 left-2 text-xs text-white bg-black/50 backdrop-blur-sm px-2 py-0.5 rounded-full pointer-events-none">
                Satellite
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toggle button (only show if not inline) */}
      {!inline && (
        <button
          onClick={() => setExpanded(v => !v)}
          className="flex items-center gap-1.5 bg-black/60 hover:bg-black/80 backdrop-blur-sm text-white text-xs px-3 py-1.5 rounded-full border border-white/10 transition-colors"
        >
          <Map className="w-3.5 h-3.5" />
          <span>Mappa</span>
          <ChevronUp className={`w-3 h-3 transition-transform ${expanded ? '' : 'rotate-180'}`} />
        </button>
      )}
    </div>
  );
}

// ── Pins overlay ──────────────────────────────────────────────────────────────
// Projects GPS coords to pixel positions over the iframe map.
function PinsOverlay({ panoramas, currentPanorama, center, zoom, width, height, onSelect }) {
  // Mercator projection helpers
  const latLngToPixel = (lat, lng) => {
    const scale = Math.pow(2, zoom);
    const worldX = (lng + 180) / 360 * 256 * scale;
    const sinLat = Math.sin(lat * Math.PI / 180);
    const worldY = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * 256 * scale;
    const centerX = (center.lng + 180) / 360 * 256 * scale;
    const sinCenterLat = Math.sin(center.lat * Math.PI / 180);
    const centerY = (0.5 - Math.log((1 + sinCenterLat) / (1 - sinCenterLat)) / (4 * Math.PI)) * 256 * scale;
    return {
      x: width / 2 + (worldX - centerX),
      y: height / 2 + (worldY - centerY),
    };
  };

  return (
    <div className="absolute inset-0 pointer-events-none">
      {panoramas.map(p => {
        const { x, y } = latLngToPixel(p.lat, p.lng);
        const isCurrent = currentPanorama?.id === p.id;
        if (x < -20 || x > width + 20 || y < -20 || y > height + 20) return null;
        return (
          <button
            key={p.id}
            onClick={() => onSelect(p)}
            title={p.title}
            style={{ left: x, top: y, transform: 'translate(-50%, -50%)' }}
            className="absolute pointer-events-auto"
          >
            {isCurrent ? (
              <span className="relative flex">
                <span className="animate-ping absolute inline-flex h-4 w-4 rounded-full bg-primary opacity-60" />
                <span className="relative inline-flex h-4 w-4 rounded-full bg-primary border-2 border-white shadow-lg" />
              </span>
            ) : (
              <span className="inline-flex h-3 w-3 rounded-full bg-white/90 border-2 border-primary shadow hover:scale-125 transition-transform" />
            )}
          </button>
        );
      })}
    </div>
  );
}