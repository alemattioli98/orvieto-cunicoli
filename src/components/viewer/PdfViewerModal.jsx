import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PDFDocument, rgb } from 'pdf-lib';
import { getFile } from '@/lib/fileStore';
import {
  X, ChevronLeft, ChevronRight, ZoomIn, ZoomOut,
  Download, Undo2, Eraser, Pen, Highlighter, Loader2, FileWarning,
} from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const COLORS = ['#ef4444', '#f59e0b', '#3b82f6', '#10b981', '#111827'];
const hexToRgb01 = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
};

/**
 * Fullscreen PDF viewer for the per-scene visura catastale.
 * Navigate pages, zoom, freehand-annotate (pen / highlighter) and export the
 * annotated PDF. Annotations are stored in PDF coordinate space (origin
 * bottom-left, y up) so they are scale-independent and export cleanly.
 */
export default function PdfViewerModal({ open, onClose, fileKey, fileName }) {
  const pageCanvasRef = useRef(null);
  const annoCanvasRef = useRef(null);
  const pdfRef = useRef(null);          // pdf.js document
  const bytesRef = useRef(null);        // original bytes (for pdf-lib export)
  const renderTaskRef = useRef(null);
  const pageSizeRef = useRef({ w: 0, h: 0 }); // current page size in PDF points
  const annotationsRef = useRef({});    // { [pageNum]: [{ tool, color, width, points:[{x,y}] }] }
  const drawingRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [numPages, setNumPages] = useState(0);
  const [pageNum, setPageNum] = useState(1);
  const [scale, setScale] = useState(1.2);
  const [tool, setTool] = useState('pen');
  const [color, setColor] = useState(COLORS[0]);
  const [exporting, setExporting] = useState(false);
  const [, forceTick] = useState(0); // re-render after annotation changes

  // ── Load the PDF when opened ──
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true); setError(''); setPageNum(1); annotationsRef.current = {};
    (async () => {
      try {
        const blob = await getFile(fileKey);
        if (!blob) { if (!cancelled) { setError('Nessun PDF caricato per questa scena.'); setLoading(false); } return; }
        const buf = await blob.arrayBuffer();
        const bytes = new Uint8Array(buf);
        bytesRef.current = bytes;
        const doc = await pdfjsLib.getDocument({ data: bytes.slice() }).promise;
        if (cancelled) return;
        pdfRef.current = doc;
        setNumPages(doc.numPages);
        setLoading(false);
      } catch (e) {
        if (!cancelled) { setError('Impossibile aprire il PDF. ' + (e?.message || '')); setLoading(false); }
      }
    })();
    return () => {
      cancelled = true;
      renderTaskRef.current?.cancel?.();
      if (pdfRef.current) { pdfRef.current.destroy?.(); pdfRef.current = null; }
    };
  }, [open, fileKey]);

  // ── Render current page + annotation overlay ──
  const redrawAnnotations = useCallback(() => {
    const canvas = annoCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const { h } = pageSizeRef.current;
    const strokes = annotationsRef.current[pageNum] || [];
    strokes.forEach((s) => {
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = s.tool === 'highlight' ? 0.35 : 1;
      ctx.lineWidth = s.width * scale;
      ctx.beginPath();
      s.points.forEach((p, i) => {
        const cx = p.x * scale;
        const cy = (h - p.y) * scale; // PDF (y up) → canvas (y down)
        if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
      });
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
  }, [pageNum, scale]);

  useEffect(() => {
    if (!open || loading || error || !pdfRef.current) return;
    let cancelled = false;
    (async () => {
      const page = await pdfRef.current.getPage(pageNum);
      if (cancelled) return;
      const viewport = page.getViewport({ scale });
      const base = page.getViewport({ scale: 1 });
      pageSizeRef.current = { w: base.width, h: base.height };

      const canvas = pageCanvasRef.current;
      const anno = annoCanvasRef.current;
      if (!canvas || !anno) return;
      canvas.width = anno.width = Math.floor(viewport.width);
      canvas.height = anno.height = Math.floor(viewport.height);
      canvas.style.width = anno.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = anno.style.height = `${Math.floor(viewport.height)}px`;

      renderTaskRef.current?.cancel?.();
      const task = page.render({ canvasContext: canvas.getContext('2d'), viewport });
      renderTaskRef.current = task;
      try { await task.promise; } catch { /* cancelled */ }
      if (!cancelled) redrawAnnotations();
    })();
    return () => { cancelled = true; };
  }, [open, loading, error, pageNum, scale, redrawAnnotations]);

  // ── Freehand drawing on the overlay ──
  const pointFromEvent = (e) => {
    const rect = annoCanvasRef.current.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    const { h } = pageSizeRef.current;
    return { x: cx / scale, y: h - cy / scale }; // store in PDF coords
  };

  const onPointerDown = (e) => {
    try { annoCanvasRef.current.setPointerCapture(e.pointerId); } catch { /* synthetic/no active pointer */ }
    const width = tool === 'highlight' ? 14 : 2.4;
    drawingRef.current = { tool, color, width, points: [pointFromEvent(e)] };
  };
  const onPointerMove = (e) => {
    if (!drawingRef.current) return;
    drawingRef.current.points.push(pointFromEvent(e));
    redrawAnnotations();
    // draw the in-progress stroke immediately
    const ctx = annoCanvasRef.current.getContext('2d');
    const { h } = pageSizeRef.current;
    const s = drawingRef.current;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = s.color; ctx.globalAlpha = s.tool === 'highlight' ? 0.35 : 1;
    ctx.lineWidth = s.width * scale;
    ctx.beginPath();
    s.points.forEach((p, i) => {
      const x = p.x * scale, y = (h - p.y) * scale;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke(); ctx.globalAlpha = 1;
  };
  const onPointerUp = () => {
    if (!drawingRef.current) return;
    if (drawingRef.current.points.length > 1) {
      const list = annotationsRef.current[pageNum] || [];
      annotationsRef.current[pageNum] = [...list, drawingRef.current];
      forceTick((t) => t + 1);
    }
    drawingRef.current = null;
  };

  const undoStroke = () => {
    const list = annotationsRef.current[pageNum] || [];
    annotationsRef.current[pageNum] = list.slice(0, -1);
    forceTick((t) => t + 1);
    redrawAnnotations();
  };
  const clearPage = () => {
    annotationsRef.current[pageNum] = [];
    forceTick((t) => t + 1);
    redrawAnnotations();
  };

  const totalAnnotations = Object.values(annotationsRef.current).reduce((n, a) => n + a.length, 0);

  // ── Export annotated PDF ──
  const handleExport = async () => {
    if (!bytesRef.current) return;
    setExporting(true);
    try {
      const doc = await PDFDocument.load(bytesRef.current);
      Object.entries(annotationsRef.current).forEach(([pStr, strokes]) => {
        const idx = Number(pStr) - 1;
        if (idx < 0 || idx >= doc.getPageCount() || !strokes?.length) return;
        const page = doc.getPage(idx);
        strokes.forEach((s) => {
          const { r, g, b } = hexToRgb01(s.color);
          const opacity = s.tool === 'highlight' ? 0.35 : 1;
          for (let i = 1; i < s.points.length; i++) {
            const p1 = s.points[i - 1], p2 = s.points[i];
            page.drawLine({
              start: { x: p1.x, y: p1.y },
              end: { x: p2.x, y: p2.y },
              thickness: s.width,
              color: rgb(r, g, b),
              opacity,
            });
          }
        });
      });
      const out = await doc.save();
      const blob = new Blob([out], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(fileName || 'visura').replace(/\.pdf$/i, '')}-annotata.pdf`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) {
      setError('Esportazione fallita. ' + (e?.message || ''));
    } finally {
      setExporting(false);
    }
  };

  // Esc closes
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-[80] flex flex-col"
          style={{ background: 'rgba(2,6,23,0.97)', backdropFilter: 'blur(6px)' }}
        >
          {/* Toolbar */}
          <div className="flex items-center gap-2 px-4 py-2.5 glass-strong flex-shrink-0 flex-wrap" style={{ borderRadius: 0, borderTop: 'none', borderLeft: 'none', borderRight: 'none' }}>
            <span className="text-white font-semibold text-sm mr-2 truncate max-w-[200px]">
              {fileName || 'Visura catastale'}
            </span>

            {/* Page nav */}
            <div className="flex items-center gap-1 bg-white/5 rounded-lg px-1 py-0.5">
              <ToolBtn onClick={() => setPageNum((n) => Math.max(1, n - 1))} disabled={pageNum <= 1} title="Pagina precedente"><ChevronLeft className="w-4 h-4" /></ToolBtn>
              <span className="text-white/70 text-xs px-1 tabular-nums">{pageNum} / {numPages || '—'}</span>
              <ToolBtn onClick={() => setPageNum((n) => Math.min(numPages, n + 1))} disabled={pageNum >= numPages} title="Pagina successiva"><ChevronRight className="w-4 h-4" /></ToolBtn>
            </div>

            {/* Zoom */}
            <div className="flex items-center gap-1 bg-white/5 rounded-lg px-1 py-0.5">
              <ToolBtn onClick={() => setScale((s) => Math.max(0.5, +(s - 0.2).toFixed(2)))} title="Riduci"><ZoomOut className="w-4 h-4" /></ToolBtn>
              <span className="text-white/70 text-xs px-1 tabular-nums">{Math.round(scale * 100)}%</span>
              <ToolBtn onClick={() => setScale((s) => Math.min(3, +(s + 0.2).toFixed(2)))} title="Ingrandisci"><ZoomIn className="w-4 h-4" /></ToolBtn>
            </div>

            {/* Drawing tools */}
            <div className="flex items-center gap-1 bg-white/5 rounded-lg px-1 py-0.5">
              <ToolBtn active={tool === 'pen'} onClick={() => setTool('pen')} title="Penna"><Pen className="w-4 h-4" /></ToolBtn>
              <ToolBtn active={tool === 'highlight'} onClick={() => setTool('highlight')} title="Evidenziatore"><Highlighter className="w-4 h-4" /></ToolBtn>
            </div>
            <div className="flex items-center gap-1">
              {COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  title={`Colore ${c}`}
                  className={`w-6 h-6 rounded-full border-2 transition-transform ${color === c ? 'border-white scale-110' : 'border-white/40 hover:border-white/70'}`}
                  style={{ background: c }}
                />
              ))}
            </div>
            <div className="flex items-center gap-1 bg-white/5 rounded-lg px-1 py-0.5">
              <ToolBtn onClick={undoStroke} title="Annulla tratto"><Undo2 className="w-4 h-4" /></ToolBtn>
              <ToolBtn onClick={clearPage} title="Cancella pagina"><Eraser className="w-4 h-4" /></ToolBtn>
            </div>

            <div className="ml-auto flex items-center gap-2">
              <button
                onClick={handleExport}
                disabled={exporting || loading || !!error}
                className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-medium rounded-lg px-3 py-1.5 transition-colors"
              >
                {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                Esporta {totalAnnotations > 0 ? `(${totalAnnotations})` : ''}
              </button>
              <button onClick={onClose} className="text-white/50 hover:text-white transition-colors p-1" title="Chiudi (Esc)">
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Page area */}
          <div className="flex-1 min-h-0 overflow-auto flex items-start justify-center p-6">
            {loading ? (
              <div className="flex flex-col items-center gap-3 text-white/60 mt-20">
                <Loader2 className="w-8 h-8 animate-spin" /> Caricamento PDF…
              </div>
            ) : error ? (
              <div className="flex flex-col items-center gap-3 text-white/60 mt-20 text-center max-w-sm">
                <FileWarning className="w-10 h-10 text-amber-400" />
                <p>{error}</p>
              </div>
            ) : (
              <div className="relative shadow-2xl" style={{ lineHeight: 0 }}>
                <canvas ref={pageCanvasRef} className="block bg-white rounded" />
                <canvas
                  ref={annoCanvasRef}
                  className="absolute inset-0 touch-none"
                  style={{ cursor: 'crosshair' }}
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerLeave={onPointerUp}
                />
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function ToolBtn({ children, onClick, disabled, active, title }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`p-2 rounded-md transition-colors disabled:opacity-30 ${
        active ? 'bg-blue-500/80 text-white' : 'text-white/80 hover:bg-white/10 hover:text-white'
      }`}
    >
      {children}
    </button>
  );
}
