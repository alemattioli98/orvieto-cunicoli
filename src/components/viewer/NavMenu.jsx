import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { Layers, PanelRightClose, ChevronsLeft, Map, Satellite, FileText, Maximize2, FileSearch, Ruler } from 'lucide-react';
import MiniMap from './MiniMap';
import TunnelMiniMap from './TunnelMiniMap';
import CadastralPositionMap from './CadastralPositionMap';
import TunnelMapModal from './TunnelMapModal';
import PdfViewerModal from './PdfViewerModal';

export const NAV_MIN = 220;
export const NAV_MAX = 460;
export const NAV_DEFAULT = 300;

function MapCard({ icon, title, subtitle, action, children }) {
  return (
    <section>
      <div className="flex items-center gap-1.5 mb-1.5">
        <span className="text-blue-300/80">{icon}</span>
        <p className="text-white/70 text-[11px] uppercase tracking-widest font-medium">{title}</p>
        {subtitle && <span className="text-white/50 text-[10px] ml-auto truncate">{subtitle}</span>}
        {action && <span className="ml-auto text-white/30 text-[10px] flex items-center gap-1">{action}</span>}
      </div>
      {children}
    </section>
  );
}

// A clickable map preview with a hover "open" overlay. Uses a div (not a
// button) so it can safely wrap maps that contain their own buttons.
function ClickableCard({ onClick, disabled, hint, icon, children }) {
  const activate = () => { if (!disabled) onClick(); };
  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      onClick={activate}
      onKeyDown={(e) => { if (!disabled && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); activate(); } }}
      className={`relative block w-full rounded-lg overflow-hidden group outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${disabled ? 'cursor-default' : 'cursor-pointer'}`}
    >
      {children}
      {!disabled && (
        <span className="absolute inset-0 flex items-center justify-center gap-1.5 bg-black/0 group-hover:bg-black/45 transition-colors opacity-0 group-hover:opacity-100 pointer-events-none">
          <span className="flex items-center gap-1.5 text-white text-xs font-medium bg-black/60 px-3 py-1.5 rounded-full backdrop-blur-sm">
            {icon}{hint}
          </span>
        </span>
      )}
    </div>
  );
}

/**
 * Fixed, drag-resizable right-hand navigation menu with three scene-tracking
 * maps. Clicking the tunnel map opens a fullscreen view with legend; clicking
 * the visura opens the per-scene PDF (navigate / annotate / export).
 */
export default function NavMenu({ panoramas = [], currentPanorama, onNavigate, open, width, onResize, onOpen, onClose }) {
  const [tunnelOpen, setTunnelOpen] = useState(false);
  const [pdf, setPdf] = useState(null); // { key, name } | null

  const hasVisura = !!currentPanorama?.visura_pdf_key;
  const hasSezione = !!currentPanorama?.sezione_pdf_key;
  const sat = currentPanorama?.lat != null ? 'attiva' : 'no GPS';

  const onHandleDown = (e) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = width;
    const move = (ev) => onResize(Math.max(NAV_MIN, Math.min(NAV_MAX, startW + (startX - ev.clientX))));
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  // Modals can be triggered even when the panel is collapsed. They are
  // portaled to <body> so `position: fixed` escapes the panel's backdrop-filter
  // / transform ancestor (which would otherwise confine them to this column).
  const modals = createPortal(
    <>
      <TunnelMapModal
        open={tunnelOpen}
        onClose={() => setTunnelOpen(false)}
        panoramas={panoramas}
        currentPanorama={currentPanorama}
        onSelect={onNavigate}
      />
      <PdfViewerModal
        open={!!pdf}
        onClose={() => setPdf(null)}
        fileKey={pdf?.key}
        fileName={pdf?.name}
      />
    </>,
    document.body
  );

  if (!open) {
    return (
      <>
        <button
          onClick={onOpen}
          title="Mostra mappe"
          className="absolute right-0 top-1/2 -translate-y-1/2 z-10 flex flex-col items-center gap-1 py-4 px-2 rounded-l-2xl glass-strong transition-all duration-200 hover:px-3"
          style={{ width: 38, borderRight: 'none' }}
        >
          <Layers className="w-4 h-4 text-blue-300" />
          <ChevronsLeft className="w-3.5 h-3.5 text-white/60" />
        </button>
        {modals}
      </>
    );
  }

  return (
    <motion.aside
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }}
      className="relative h-full flex flex-col"
      style={{
        width,
        background: 'hsla(220, 30%, 11%, 0.72)',
        backdropFilter: 'blur(26px) saturate(180%)',
        WebkitBackdropFilter: 'blur(26px) saturate(180%)',
        borderLeft: '1px solid rgba(255,255,255,0.12)',
        boxShadow: 'inset 1px 0 0 rgba(255,255,255,0.06), -16px 0 48px rgba(0,0,0,0.4)',
      }}
    >
      {/* Drag handle */}
      <div
        onPointerDown={onHandleDown}
        title="Trascina per ridimensionare"
        className="absolute left-0 top-0 h-full w-1.5 -ml-0.5 cursor-col-resize z-20 group"
      >
        <div className="absolute inset-y-0 left-0 w-0.5 bg-white/10 group-hover:bg-blue-400/70 transition-colors" />
        <div className="absolute top-1/2 -translate-y-1/2 left-1/2 -translate-x-1/2 w-1 h-10 rounded-full bg-white/20 group-hover:bg-blue-400/80 transition-colors" />
      </div>

      {/* Header */}
      <div className="flex items-center justify-between pl-4 pr-3 py-3 border-b border-white/10 flex-shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Layers className="w-4 h-4 text-blue-300 flex-shrink-0" />
          <p className="text-white/70 text-[11px] uppercase tracking-widest font-medium truncate">Mappe di navigazione</p>
        </div>
        <button
          onClick={onClose}
          title="Nascondi"
          className="text-white/60 hover:text-white transition-colors p-2 rounded-lg hover:bg-white/10 flex-shrink-0"
        >
          <PanelRightClose className="w-4 h-4" />
        </button>
      </div>

      {/* Maps */}
      <div className="flex-1 overflow-y-auto p-3 space-y-5">
        <MapCard icon={<Map className="w-3.5 h-3.5" />} title="Mappa cunicoli">
          <ClickableCard onClick={() => setTunnelOpen(true)} hint="Ingrandisci" icon={<Maximize2 className="w-3.5 h-3.5" />}>
            {/* Points aren't individually clickable in the preview — the whole
                card opens the fullscreen map, where navigation is available. */}
            <TunnelMiniMap panoramas={panoramas} currentPanorama={currentPanorama} />
          </ClickableCard>
        </MapCard>

        <MapCard icon={<Satellite className="w-3.5 h-3.5" />} title="Vista satellitare" subtitle={sat}>
          {currentPanorama?.lat != null ? (
            <div className="flex justify-center">
              <MiniMap panoramas={panoramas} currentPanorama={currentPanorama} onSelect={onNavigate} inline />
            </div>
          ) : (
            <div className="flex items-center justify-center rounded-lg text-white/55 text-[11px] text-center px-3 h-28 bg-white/5 border border-white/10">
              Coordinate GPS non impostate per questa scena
            </div>
          )}
        </MapCard>

        <MapCard icon={<FileText className="w-3.5 h-3.5" />} title="Visura catastale" subtitle={hasVisura ? 'PDF' : 'no PDF'}>
          <ClickableCard
            onClick={() => setPdf({ key: currentPanorama.visura_pdf_key, name: currentPanorama.visura_pdf_name })}
            disabled={!hasVisura}
            hint="Apri visura"
            icon={<FileSearch className="w-3.5 h-3.5" />}
          >
            <CadastralPositionMap panorama={currentPanorama} />
          </ClickableCard>
          {!hasVisura && (
            <p className="text-white/45 text-[10px] mt-1">Nessun PDF visura caricato per questa scena.</p>
          )}
        </MapCard>

        <MapCard icon={<Ruler className="w-3.5 h-3.5" />} title="Sezione cunicoli" subtitle={hasSezione ? 'PDF' : 'no PDF'}>
          <ClickableCard
            onClick={() => setPdf({ key: currentPanorama.sezione_pdf_key, name: currentPanorama.sezione_pdf_name })}
            disabled={!hasSezione}
            hint="Apri sezione"
            icon={<FileSearch className="w-3.5 h-3.5" />}
          >
            <div className="flex flex-col items-center justify-center gap-2 rounded-lg h-28 bg-white/5 border border-white/10">
              <Ruler className="w-7 h-7 text-blue-300/70" />
              <span className="text-white/55 text-[11px]">
                {hasSezione ? (currentPanorama.sezione_pdf_name || 'Sezione (PDF)') : 'Nessun PDF sezione'}
              </span>
            </div>
          </ClickableCard>
        </MapCard>
      </div>

      {modals}
    </motion.aside>
  );
}
