import React, { useRef, useState, useCallback } from 'react';
import { MousePointer2, PlusCircle, Spline, Trash2, Pencil } from 'lucide-react';
import NodeAssignDialog from './NodeAssignDialog';

const TUNNEL_MAP_URL = '/tunnel-map.png';

const TOOLS = [
  { id: 'select', icon: MousePointer2, label: 'Seleziona' },
  { id: 'add', icon: PlusCircle, label: 'Aggiungi punto' },
  { id: 'link', icon: Spline, label: 'Collega' },
];

/**
 * Visual topology editor: draw nodes (scenes) and edges (connections)
 * on top of the tunnel map. Edges are bidirectional and translate into
 * each scene's `connections` list.
 */
export default function RouteMapEditor({
  panoramas = [],
  selectedId,
  onSelectScene,
  onCreateAt,
  onAttachAt,
  onMoveNode,
  onToggleConnection,
  onEditScene,
}) {
  const ref = useRef(null);
  const [tool, setTool] = useState('select');
  const [dialogPos, setDialogPos] = useState(null); // {x,y} pending new node
  const [linkFrom, setLinkFrom] = useState(null);
  const [dragId, setDragId] = useState(null);
  const [dragPos, setDragPos] = useState(null); // live {x,y} while dragging
  const movedRef = useRef(false);

  const placed = panoramas.filter(p => p.tunnel_x != null && p.tunnel_y != null);
  const unplaced = panoramas.filter(p => p.tunnel_x == null || p.tunnel_y == null);
  const byId = Object.fromEntries(panoramas.map(p => [p.id, p]));

  // current visual position of a node (live drag overrides stored value)
  const nodePos = (p) => (dragId === p.id && dragPos ? dragPos : { x: p.tunnel_x, y: p.tunnel_y });

  const toPct = useCallback((e) => {
    const rect = ref.current.getBoundingClientRect();
    return {
      x: Math.round(((e.clientX - rect.left) / rect.width) * 1000) / 10,
      y: Math.round(((e.clientY - rect.top) / rect.height) * 1000) / 10,
    };
  }, []);

  const handleMapClick = (e) => {
    if (tool !== 'add' || dragId) return;
    setDialogPos(toPct(e));
  };

  const handleNodeClick = (e, p) => {
    e.stopPropagation();
    if (movedRef.current) return; // ignore click that ended a drag
    if (tool === 'link') {
      if (!linkFrom) { setLinkFrom(p.id); return; }
      if (linkFrom !== p.id) { onToggleConnection(linkFrom, p.id); setLinkFrom(null); }
      else setLinkFrom(null);
      return;
    }
    onSelectScene(p.id);
  };

  // ── node dragging (select tool) — local state during drag, save on release ──
  const handlePointerDown = (e, p) => {
    movedRef.current = false; // reset before any new interaction
    if (tool !== 'select') return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragId(p.id);
    setDragPos({ x: p.tunnel_x, y: p.tunnel_y });
    movedRef.current = false;
    onSelectScene(p.id);
  };
  const handleNodePointerMove = (e) => {
    if (!dragId) return;
    const { x, y } = toPct(e);
    movedRef.current = true;
    setDragPos({ x: Math.max(0, Math.min(100, x)), y: Math.max(0, Math.min(100, y)) });
  };
  const handlePointerUp = () => {
    if (dragId && dragPos && movedRef.current) {
      onMoveNode(dragId, { tunnel_x: dragPos.x, tunnel_y: dragPos.y });
    }
    setDragId(null);
    setDragPos(null);
  };

  // build unique edge list
  const edges = [];
  const seen = new Set();
  placed.forEach(p => {
    (p.connections || []).forEach(cid => {
      const key = [p.id, cid].sort().join('|');
      const target = byId[cid];
      if (!seen.has(key) && target && target.tunnel_x != null) {
        seen.add(key);
        edges.push({ key, a: nodePos(p), b: nodePos(target) });
      }
    });
  });

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-border bg-card flex-shrink-0">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mr-1">Strumento</span>
        {TOOLS.map(t => (
          <button
            key={t.id}
            onClick={() => { setTool(t.id); setLinkFrom(null); }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-colors ${
              tool === t.id ? 'bg-primary text-primary-foreground' : 'hover:bg-muted text-foreground'
            }`}
          >
            <t.icon className="w-4 h-4" /> {t.label}
          </button>
        ))}
        {tool === 'link' && (
          <span className="text-xs text-muted-foreground ml-2">
            {linkFrom ? 'Clicca il secondo punto per collegare/scollegare' : 'Clicca il primo punto'}
          </span>
        )}
        <div className="ml-auto text-xs text-muted-foreground">{placed.length} punti · {edges.length} collegamenti</div>
      </div>

      {/* Canvas */}
      <div className="flex-1 overflow-auto p-6 bg-muted/30">
        <div
          ref={ref}
          onClick={handleMapClick}
          onPointerMove={handleNodePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className={`relative w-full max-w-4xl mx-auto rounded-xl overflow-hidden border border-border bg-white shadow-sm ${
            tool === 'add' ? 'cursor-crosshair' : 'cursor-default'
          }`}
        >
          <img src={TUNNEL_MAP_URL} alt="Mappa cunicoli" className="w-full object-contain pointer-events-none select-none" draggable={false} />

          {/* Edges */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
            {edges.map(({ key, a, b }) => (
              <line
                key={key}
                x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                stroke="#2563eb" strokeWidth="0.4" strokeLinecap="round" vectorEffect="non-scaling-stroke"
                style={{ strokeWidth: 2.5 }}
              />
            ))}
          </svg>

          {/* Nodes */}
          {placed.map(p => {
            const isSel = selectedId === p.id;
            const isLinkSrc = linkFrom === p.id;
            const pos = nodePos(p);
            const dragging = dragId === p.id;
            return (
              <div
                key={p.id}
                onPointerDown={(e) => handlePointerDown(e, p)}
                onClick={(e) => { if (movedRef.current) { e.stopPropagation(); return; } handleNodeClick(e, p); }}
                title={p.title}
                className="absolute -translate-x-1/2 -translate-y-1/2 group"
                style={{ left: `${pos.x}%`, top: `${pos.y}%`, cursor: tool === 'select' ? (dragging ? 'grabbing' : 'grab') : 'pointer', touchAction: 'none' }}
              >
                <span className={`block rounded-full border-2 border-white transition-all ${
                  isLinkSrc ? 'w-5 h-5 bg-amber-500 shadow-[0_0_0_5px_rgba(245,158,11,0.4)]'
                  : isSel ? 'w-5 h-5 bg-blue-600 shadow-[0_0_0_5px_rgba(37,99,235,0.35)]'
                  : 'w-4 h-4 bg-red-500 group-hover:scale-125 shadow-[0_2px_6px_rgba(0,0,0,0.4)]'
                }`} />
                <span className="absolute left-1/2 -translate-x-1/2 top-full mt-1 px-1.5 py-0.5 rounded bg-slate-900/85 text-white text-[10px] whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                  {p.title}{!p.image_url ? ' (no foto)' : ''}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected scene quick actions */}
      {selectedId && byId[selectedId] && (
        <div className="flex items-center gap-2 px-4 py-2.5 border-t border-border bg-card flex-shrink-0">
          <span className="text-sm font-medium truncate flex-1">{byId[selectedId].title}</span>
          {(() => {
            const needsCreate = !byId[selectedId].image_url;
            return (
              <button onClick={() => onEditScene(selectedId)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm bg-primary text-primary-foreground hover:bg-primary/90">
                {needsCreate ? <PlusCircle className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
                {needsCreate ? 'Crea scena' : 'Modifica scena'}
              </button>
            );
          })()}
          <button
            onClick={() => onMoveNode(selectedId, { tunnel_x: null, tunnel_y: null })}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm text-destructive hover:bg-destructive/10"
          >
            <Trash2 className="w-3.5 h-3.5" /> Rimuovi dalla mappa
          </button>
        </div>
      )}

      <NodeAssignDialog
        open={!!dialogPos}
        onClose={() => setDialogPos(null)}
        unplacedScenes={unplaced}
        onCreate={(title) => { onCreateAt(title, dialogPos); setDialogPos(null); }}
        onAttach={(scene) => { onAttachAt(scene, dialogPos); setDialogPos(null); }}
      />
    </div>
  );
}