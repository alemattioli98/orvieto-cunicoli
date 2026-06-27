import React, { useRef, useEffect, useState, useCallback } from 'react';
import * as THREE from 'three';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { X, MousePointer, Trash2, Navigation, ArrowRight, Plus, Eye, CheckCircle2, Clock, MapPin, Film } from 'lucide-react';
import ViewSequenceEditor from './ViewSequenceEditor';

// ─────────────────────────────────────────────────────────────
// Mini 360° viewer shared between arrival + sequence steps
// ─────────────────────────────────────────────────────────────
function PanoViewer({ imageUrl, initialYaw = 0, initialPitch = 0, onOrientationChange, height = 220, label }) {
  const containerRef = useRef(null);
  const rendererRef = useRef(null);
  const animIdRef = useRef(null);
  const lonRef = useRef(initialYaw);
  const latRef = useRef(initialPitch);
  const isDragging = useRef(false);
  const prevMouse = useRef({ x: 0, y: 0 });
  const [liveYaw, setLiveYaw] = useState(Math.round(initialYaw));
  const [livePitch, setLivePitch] = useState(Math.round(initialPitch));
  const [justCaptured, setJustCaptured] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !imageUrl) return;

    if (rendererRef.current) {
      cancelAnimationFrame(animIdRef.current);
      rendererRef.current.dispose();
      if (container.contains(rendererRef.current.domElement))
        container.removeChild(rendererRef.current.domElement);
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, container.clientWidth / container.clientHeight, 1, 1100);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const geo = new THREE.SphereGeometry(500, 60, 40);
    geo.scale(-1, 1, 1);
    const tex = new THREE.TextureLoader().load(imageUrl);
    tex.colorSpace = THREE.SRGBColorSpace;
    scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex })));

    // Set initial orientation
    lonRef.current = initialYaw;
    latRef.current = initialPitch;

    const animate = () => {
      animIdRef.current = requestAnimationFrame(animate);
      const phi = THREE.MathUtils.degToRad(90 - latRef.current);
      const theta = THREE.MathUtils.degToRad(lonRef.current);
      camera.lookAt(500 * Math.sin(phi) * Math.cos(theta), 500 * Math.cos(phi), 500 * Math.sin(phi) * Math.sin(theta));
      renderer.render(scene, camera);
    };
    animate();

    const onDown = (e) => { isDragging.current = true; prevMouse.current = { x: e.clientX, y: e.clientY }; e.preventDefault(); };
    const onMove = (e) => {
      if (!isDragging.current) return;
      lonRef.current -= (e.clientX - prevMouse.current.x) * 0.2;
      latRef.current = Math.max(-85, Math.min(85, latRef.current + (e.clientY - prevMouse.current.y) * 0.2));
      prevMouse.current = { x: e.clientX, y: e.clientY };
      setLiveYaw(Math.round(lonRef.current));
      setLivePitch(Math.round(latRef.current));
    };
    const onUp = () => { isDragging.current = false; };

    renderer.domElement.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);

    return () => {
      cancelAnimationFrame(animIdRef.current);
      renderer.dispose();
      if (container.contains(renderer.domElement)) container.removeChild(renderer.domElement);
      renderer.domElement.removeEventListener('mousedown', onDown);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [imageUrl]); // eslint-disable-line

  const capture = () => {
    const yaw = Math.round(lonRef.current);
    const pitch = Math.round(latRef.current);
    onOrientationChange?.(yaw, pitch);
    setJustCaptured(true);
    setTimeout(() => setJustCaptured(false), 1000);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="relative rounded-xl overflow-hidden border border-border bg-black" style={{ height }}>
        <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
        {/* Crosshair */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-6 h-6 rounded-full border-2 border-white/70 flex items-center justify-center shadow-[0_0_8px_rgba(0,0,0,0.5)]">
            <div className="w-1.5 h-1.5 rounded-full bg-white" />
          </div>
        </div>
        {/* Label */}
        {label && (
          <div className="absolute top-2 left-2 pointer-events-none">
            <span className="text-[11px] text-white/80 bg-black/60 px-2 py-0.5 rounded-full">{label}</span>
          </div>
        )}
        {/* Coords */}
        <div className="absolute bottom-2 left-2 flex gap-1.5 pointer-events-none">
          <span className="text-[11px] font-mono text-white/80 bg-black/60 px-2 py-0.5 rounded-full">
            Y <span className="text-blue-700 dark:text-blue-300 font-bold">{liveYaw}°</span>
          </span>
          <span className="text-[11px] font-mono text-white/80 bg-black/60 px-2 py-0.5 rounded-full">
            P <span className="text-blue-700 dark:text-blue-300 font-bold">{livePitch}°</span>
          </span>
        </div>
        {/* Capture flash */}
        {justCaptured && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="bg-green-500/90 text-white rounded-xl px-4 py-2 flex items-center gap-2 text-sm font-semibold shadow-lg">
              <CheckCircle2 className="w-4 h-4" /> Catturato!
            </div>
          </div>
        )}
      </div>
      {onOrientationChange && (
        <Button type="button" size="sm" onClick={capture} className="gap-1.5 bg-green-600 hover:bg-green-700 text-white">
          <Plus className="w-3.5 h-3.5" /> Cattura questa vista
        </Button>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Main hotspot editor with 360° viewer for placement
// ─────────────────────────────────────────────────────────────
export default function HotspotEditor({ imageUrl, hotspots, onChange, allPanoramas, currentPanoramaId }) {
  const containerRef = useRef(null);
  const sceneRef = useRef({});
  const isDragging = useRef(false);
  const hasDragged = useRef(false);
  const previousMouse = useRef({ x: 0, y: 0 });
  const lon = useRef(0);
  const lat = useRef(0);
  const fov = useRef(75);
  const hotspotMeshes = useRef([]);

  const [placing, setPlacing] = useState(false);
  const [pendingPos, setPendingPos] = useState(null);
  const [selected, setSelected] = useState(null);

  const otherPanoramas = allPanoramas.filter(p => p.id !== currentPanoramaId);

  // ── Sprite builder ───────────────────────────────────────────
  const buildSprite = useCallback((hs, isSelected = false) => {
    const canvas = document.createElement('canvas');
    canvas.width = 128; canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const color = isSelected ? 'rgba(251,191,36,0.9)' : 'rgba(59,130,246,0.85)';
    const colorMid = isSelected ? 'rgba(251,191,36,0.3)' : 'rgba(59,130,246,0.25)';
    const g = ctx.createRadialGradient(64, 64, 16, 64, 64, 64);
    g.addColorStop(0, color); g.addColorStop(0.5, colorMid); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    ctx.beginPath(); ctx.arc(64, 64, 22, 0, Math.PI * 2);
    ctx.fillStyle = isSelected ? '#fbbf24' : 'rgba(255,255,255,0.96)'; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(54, 75); ctx.lineTo(64, 50); ctx.lineTo(74, 75); ctx.lineTo(64, 67);
    ctx.closePath();
    ctx.fillStyle = isSelected ? '#1e293b' : '#3b82f6'; ctx.fill();
    const tex = new THREE.CanvasTexture(canvas);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    const yr = THREE.MathUtils.degToRad(hs.yaw || 0);
    const pr = THREE.MathUtils.degToRad(hs.pitch || 0);
    sprite.position.set(450 * Math.cos(pr) * Math.sin(yr), 450 * Math.sin(pr), 450 * Math.cos(pr) * Math.cos(yr));
    sprite.scale.set(55, 55, 1);
    sprite.userData = { hotspotIndex: hs._idx };
    return sprite;
  }, []);

  const rebuildSprites = useCallback(() => {
    const { scene } = sceneRef.current;
    if (!scene) return;
    hotspotMeshes.current.forEach(s => scene.remove(s));
    hotspotMeshes.current = [];
    hotspots.forEach((hs, idx) => {
      const sprite = buildSprite({ ...hs, _idx: idx }, idx === selected);
      scene.add(sprite);
      hotspotMeshes.current.push(sprite);
    });
  }, [hotspots, selected, buildSprite]);

  // ── Three.js init ────────────────────────────────────────────
  const initScene = useCallback((url) => {
    const container = containerRef.current;
    if (!container || !url) return;
    if (sceneRef.current.renderer) {
      cancelAnimationFrame(sceneRef.current.animId);
      sceneRef.current.renderer.dispose();
      if (container.contains(sceneRef.current.renderer.domElement))
        container.removeChild(sceneRef.current.renderer.domElement);
    }
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, container.clientWidth / container.clientHeight, 1, 1100);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);
    const geo = new THREE.SphereGeometry(500, 60, 40);
    geo.scale(-1, 1, 1);
    const tex = new THREE.TextureLoader().load(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex })));
    sceneRef.current = { scene, camera, renderer, geo };
    const animate = () => {
      sceneRef.current.animId = requestAnimationFrame(animate);
      const phi = THREE.MathUtils.degToRad(90 - lat.current);
      const theta = THREE.MathUtils.degToRad(lon.current);
      camera.lookAt(new THREE.Vector3(
        500 * Math.sin(phi) * Math.cos(theta),
        500 * Math.cos(phi),
        500 * Math.sin(phi) * Math.sin(theta)
      ));
      renderer.render(scene, camera);
    };
    animate();
  }, []);

  useEffect(() => {
    initScene(imageUrl);
    const onResize = () => {
      const c = containerRef.current;
      if (!c || !sceneRef.current.camera) return;
      sceneRef.current.camera.aspect = c.clientWidth / c.clientHeight;
      sceneRef.current.camera.updateProjectionMatrix();
      sceneRef.current.renderer?.setSize(c.clientWidth, c.clientHeight);
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(sceneRef.current.animId);
      sceneRef.current.renderer?.dispose();
      const c = containerRef.current;
      if (c && sceneRef.current.renderer && c.contains(sceneRef.current.renderer.domElement))
        c.removeChild(sceneRef.current.renderer.domElement);
    };
  }, [imageUrl, initScene]);

  useEffect(() => { rebuildSprites(); }, [rebuildSprites]);

  // ── Mouse events ──────────────────────────────────────────────
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const onDown = (e) => { isDragging.current = true; hasDragged.current = false; previousMouse.current = { x: e.clientX, y: e.clientY }; };
    const onMove = (e) => {
      if (!isDragging.current) return;
      const dx = e.clientX - previousMouse.current.x;
      const dy = e.clientY - previousMouse.current.y;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) hasDragged.current = true;
      lon.current -= dx * 0.2;
      lat.current = Math.max(-85, Math.min(85, lat.current + dy * 0.2));
      previousMouse.current = { x: e.clientX, y: e.clientY };
    };
    const onUp = () => { isDragging.current = false; };
    const onClick = (e) => {
      if (hasDragged.current) return;
      const { camera } = sceneRef.current;
      const rect = container.getBoundingClientRect();
      const mouse = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(mouse, camera);
      const hits = raycaster.intersectObjects(hotspotMeshes.current);
      if (hits.length > 0) {
        setSelected(hits[0].object.userData.hotspotIndex);
        setPlacing(false);
        setPendingPos(null);
        return;
      }
      if (placing) {
        const dir = raycaster.ray.direction.clone().normalize();
        const yaw = Math.round(THREE.MathUtils.radToDeg(Math.atan2(dir.x, dir.z)));
        const pitch = Math.round(THREE.MathUtils.radToDeg(Math.asin(dir.y)));
        setPendingPos({ yaw, pitch });
        setPlacing(false);
      } else {
        setSelected(null);
      }
    };
    const onWheel = (e) => {
      fov.current = Math.max(30, Math.min(100, fov.current + e.deltaY * 0.05));
      if (sceneRef.current.camera) { sceneRef.current.camera.fov = fov.current; sceneRef.current.camera.updateProjectionMatrix(); }
    };
    container.addEventListener('mousedown', onDown);
    container.addEventListener('mousemove', onMove);
    container.addEventListener('mouseup', onUp);
    container.addEventListener('mouseleave', onUp);
    container.addEventListener('click', onClick);
    container.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      container.removeEventListener('mousedown', onDown);
      container.removeEventListener('mousemove', onMove);
      container.removeEventListener('mouseup', onUp);
      container.removeEventListener('mouseleave', onUp);
      container.removeEventListener('click', onClick);
      container.removeEventListener('wheel', onWheel);
    };
  }, [placing]);

  // ── Actions ───────────────────────────────────────────────────
  const confirmPending = (targetId) => {
    const target = allPanoramas.find(p => p.id === targetId);
    const newHotspot = {
      yaw: pendingPos.yaw,
      pitch: pendingPos.pitch,
      target_panorama_id: targetId,
      target_title: target?.title || '',
      view_sequence: [],
    };
    const newList = [...hotspots, newHotspot];
    onChange(newList);
    setPendingPos(null);
    setSelected(newList.length - 1);
  };

  const updateSelected = (key, value) => {
    if (key === 'target_panorama_id') {
      const t = allPanoramas.find(p => p.id === value);
      onChange(hotspots.map((hs, i) => i === selected ? { ...hs, target_panorama_id: value, target_title: t?.title || '', view_sequence: [] } : hs));
    } else {
      onChange(hotspots.map((hs, i) => i === selected ? { ...hs, [key]: value } : hs));
    }
  };

  const deleteSelected = () => {
    onChange(hotspots.filter((_, i) => i !== selected));
    setSelected(null);
  };

  const selectedHs = selected !== null ? hotspots[selected] : null;
  const destPano = selectedHs ? allPanoramas.find(p => p.id === selectedHs.target_panorama_id) : null;

  return (
    <div className="flex flex-col gap-4">

      {/* ── Main layout: viewer + sidebar ── */}
      <div className="flex gap-4">
        {/* 360° placement viewer */}
        <div className="relative rounded-2xl overflow-hidden border border-border bg-black flex-1" style={{ height: 380 }}>
          <div ref={containerRef} className="w-full h-full" style={{ cursor: placing ? 'crosshair' : 'grab' }} />
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
            <span className={`text-xs px-3 py-1.5 rounded-full backdrop-blur-sm font-medium ${placing ? 'bg-yellow-400/90 text-black' : 'text-white/80 bg-black/50'}`}>
              {placing ? '📍 Clicca per posizionare la freccia' : 'Trascina · Scroll per zoom'}
            </span>
            <span className="text-white/60 text-xs bg-black/50 backdrop-blur-sm px-2.5 py-1 rounded-full">
              {hotspots.length} {hotspots.length === 1 ? 'freccia' : 'frecce'}
            </span>
          </div>
          <div className="absolute bottom-3 left-3">
            <Button type="button" size="sm"
              onClick={() => { setPlacing(p => !p); setSelected(null); setPendingPos(null); }}
              className={placing ? 'bg-yellow-400 hover:bg-yellow-500 text-black shadow-lg' : 'bg-primary shadow-lg'}
            >
              {placing
                ? <><X className="w-3.5 h-3.5 mr-1.5" />Annulla</>
                : <><MousePointer className="w-3.5 h-3.5 mr-1.5" />Aggiungi freccia</>}
            </Button>
          </div>
        </div>

        {/* Right panel */}
        <div className="w-72 flex-shrink-0 flex flex-col gap-3">

          {/* Pending: choose destination */}
          {pendingPos && (
            <div className="flex-1 flex flex-col rounded-2xl border-2 border-amber-500/40 bg-amber-500/10 overflow-hidden">
              <div className="bg-amber-400/30 px-4 py-3 border-b border-amber-500/30 flex-shrink-0">
                <p className="text-sm font-bold text-amber-700 dark:text-amber-200">📍 Freccia posizionata</p>
                <p className="text-xs text-amber-700 mt-0.5">Yaw {pendingPos.yaw}° · Pitch {pendingPos.pitch}°</p>
                <p className="text-xs text-amber-700 dark:text-amber-300 mt-1 font-medium">Dove porta questa freccia?</p>
              </div>
              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {otherPanoramas.map(p => (
                  <button key={p.id} type="button" onClick={() => confirmPending(p.id)}
                    className="w-full flex items-center gap-2.5 p-2 rounded-xl border border-amber-500/30 bg-white hover:bg-amber-500/10 hover:border-amber-400 transition-all text-left group">
                    <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 bg-amber-100">
                      {(p.thumbnail_url || p.image_url) && <img src={p.thumbnail_url || p.image_url} alt={p.title} className="w-full h-full object-cover" />}
                    </div>
                    <span className="text-sm font-medium truncate flex-1">{p.title}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-amber-400 group-hover:text-amber-600 flex-shrink-0 transition-colors" />
                  </button>
                ))}
              </div>
              <div className="px-3 pb-3 flex-shrink-0">
                <Button type="button" variant="ghost" size="sm" className="w-full" onClick={() => setPendingPos(null)}>
                  <X className="w-3.5 h-3.5 mr-1" /> Annulla
                </Button>
              </div>
            </div>
          )}

          {/* Selected hotspot header */}
          {!pendingPos && selectedHs && (
            <div className="rounded-2xl border-2 border-blue-500/40 bg-blue-500/10 overflow-hidden">
              <div className="bg-blue-100 px-4 py-3 border-b border-blue-500/30 flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-blue-700 dark:text-blue-200 flex items-center gap-1.5">
                    <Navigation className="w-4 h-4" /> Freccia {selected + 1}
                  </p>
                  {selectedHs.target_title && (
                    <p className="text-xs text-blue-600 mt-0.5">→ {selectedHs.target_title}</p>
                  )}
                </div>
                <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:bg-destructive/10" onClick={deleteSelected}>
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
              <div className="p-3 space-y-3">
                {/* Position */}
                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold text-blue-700 dark:text-blue-300 uppercase tracking-wider">Posizione freccia</p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-xs text-blue-700">Yaw (°)</Label>
                      <Input type="number" value={selectedHs.yaw} onChange={e => updateSelected('yaw', Number(e.target.value))} className="h-8 text-sm" />
                    </div>
                    <div>
                      <Label className="text-xs text-blue-700">Pitch (°)</Label>
                      <Input type="number" value={selectedHs.pitch} onChange={e => updateSelected('pitch', Number(e.target.value))} className="h-8 text-sm" />
                    </div>
                  </div>
                </div>
                {/* Destination */}
                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold text-blue-700 dark:text-blue-300 uppercase tracking-wider">Scena destinazione</p>
                  <Select value={selectedHs.target_panorama_id} onValueChange={val => updateSelected('target_panorama_id', val)}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Seleziona scena..." /></SelectTrigger>
                    <SelectContent>
                      {otherPanoramas.map(p => (
                        <SelectItem key={p.id} value={p.id}>
                          <span className="flex items-center gap-2">
                            {(p.thumbnail_url || p.image_url) && <img src={p.thumbnail_url || p.image_url} className="w-5 h-5 rounded object-cover" />}
                            {p.title}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button type="button" variant="ghost" size="sm" className="w-full text-muted-foreground" onClick={() => setSelected(null)}>
                  <X className="w-3.5 h-3.5 mr-1" /> Deseleziona
                </Button>
              </div>
            </div>
          )}

          {/* Empty state */}
          {!pendingPos && !selectedHs && (
            <div className="flex-1 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-muted/20 text-center p-6 gap-3">
              <MousePointer className="w-8 h-8 text-muted-foreground/40" />
              <div>
                <p className="text-sm font-medium text-muted-foreground">Nessuna freccia selezionata</p>
                <p className="text-xs text-muted-foreground/60 mt-1">Clicca una freccia nella scena o aggiungine una nuova</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Arrival + Sequence editor ── */}
      {selectedHs && destPano && (
        <ViewSequenceEditor
          key={`vse-${selected}-${destPano.id}`}
          panorama={destPano}
          sourceTitle={currentPanoramaId ? allPanoramas.find(p => p.id === currentPanoramaId)?.title : 'questa scena'}
          sequence={selectedHs.view_sequence || []}
          onChange={(sequence) => {
            onChange(hotspots.map((hs, i) => i === selected ? { ...hs, view_sequence: sequence } : hs));
          }}
        />
      )}

      {/* ── Hotspot list ── */}
      {hotspots.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground font-bold uppercase tracking-wider">Riepilogo frecce</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {hotspots.map((hs, i) => {
              const dest = allPanoramas.find(p => p.id === hs.target_panorama_id);
              const isSelected = selected === i;
              const hasArrival = hs.view_sequence && hs.view_sequence.length > 0;
              const stepCount = hs.view_sequence ? hs.view_sequence.length - 1 : 0;
              return (
                <div key={i} onClick={() => { setSelected(i); setPendingPos(null); }}
                  className={`flex items-center gap-3 px-3 py-2 rounded-xl border cursor-pointer transition-all ${
                    isSelected ? 'bg-blue-500/10 border-blue-500/40 shadow-sm' : 'bg-muted/30 border-border hover:bg-muted/60 hover:border-blue-500/30'
                  }`}
                >
                  <div className="w-8 h-8 rounded-lg overflow-hidden flex-shrink-0 bg-muted">
                    {dest?.image_url && <img src={dest.thumbnail_url || dest.image_url} alt={dest.title} className="w-full h-full object-cover" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold truncate">{dest?.title || <span className="text-muted-foreground italic">Non impostata</span>}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[10px] text-muted-foreground">Yaw {hs.yaw}° · Pitch {hs.pitch}°</span>
                      {hasArrival && <span className="text-[10px] text-emerald-600 font-medium">✓ arrivo</span>}
                      {stepCount > 0 && <span className="text-[10px] text-blue-600 font-medium">{stepCount} step</span>}
                    </div>
                  </div>
                  {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-blue-500 flex-shrink-0" />}
                  <button type="button"
                    onClick={(e) => { e.stopPropagation(); onChange(hotspots.filter((_, j) => j !== i)); if (selected === i) setSelected(null); }}
                    className="p-1 rounded hover:bg-destructive/10 text-destructive opacity-40 hover:opacity-100 transition-opacity flex-shrink-0">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}