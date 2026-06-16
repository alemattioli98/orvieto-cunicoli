import React, { useRef, useEffect, useState, useCallback } from 'react';
import * as THREE from 'three';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { X, Crosshair, MousePointer, Trash2, Info } from 'lucide-react';

/**
 * Info hotspot editor — same 3D interaction as HotspotEditor but for amber info pins.
 * Click "Aggiungi pin" then click in the 360° scene to place it.
 */
export default function InfoHotspotEditor({ imageUrl, hotspots = [], onChange }) {
  const containerRef = useRef(null);
  const sceneRef = useRef({});
  const isDragging = useRef(false);
  const hasDragged = useRef(false);
  const previousMouse = useRef({ x: 0, y: 0 });
  const lon = useRef(0);
  const lat = useRef(0);
  const fov = useRef(75);
  const spriteMeshes = useRef([]);

  const [placing, setPlacing] = useState(false);
  const [selected, setSelected] = useState(null); // index

  // ── Sprite factory ─────────────────────────────────────────────────────────
  const buildSprite = useCallback((hs, isSelected = false) => {
    const canvas = document.createElement('canvas');
    canvas.width = 128; canvas.height = 128;
    const ctx = canvas.getContext('2d');

    const col = isSelected ? '#fbbf24' : '#f59e0b';
    const glow = ctx.createRadialGradient(64, 64, 16, 64, 64, 64);
    glow.addColorStop(0, isSelected ? 'rgba(251,191,36,0.9)' : 'rgba(245,158,11,0.85)');
    glow.addColorStop(0.5, isSelected ? 'rgba(251,191,36,0.3)' : 'rgba(245,158,11,0.25)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, 128, 128);

    ctx.beginPath(); ctx.arc(64, 64, 22, 0, Math.PI * 2);
    ctx.fillStyle = col; ctx.fill();
    ctx.strokeStyle = 'white'; ctx.lineWidth = 3; ctx.stroke();

    // "i"
    ctx.font = 'bold 22px serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'white'; ctx.fillText('i', 64, 64);

    const tex = new THREE.CanvasTexture(canvas);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, sizeAttenuation: false }));
    const yr = THREE.MathUtils.degToRad(hs.yaw || 0);
    const pr = THREE.MathUtils.degToRad(hs.pitch || 0);
    const r = 450;
    sprite.position.set(r * Math.cos(pr) * Math.sin(yr), r * Math.sin(pr), r * Math.cos(pr) * Math.cos(yr));
    sprite.scale.set(0.14, 0.14, 1);
    sprite.userData = { idx: hs._idx };
    return sprite;
  }, []);

  const rebuildSprites = useCallback(() => {
    const { scene } = sceneRef.current;
    if (!scene) return;
    spriteMeshes.current.forEach(s => scene.remove(s));
    spriteMeshes.current = [];
    hotspots.forEach((hs, idx) => {
      const sp = buildSprite({ ...hs, _idx: idx }, idx === selected);
      scene.add(sp);
      spriteMeshes.current.push(sp);
    });
  }, [hotspots, selected, buildSprite]);

  // ── Three.js scene ─────────────────────────────────────────────────────────
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !imageUrl) return;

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
    const tex = new THREE.TextureLoader().load(imageUrl);
    tex.colorSpace = THREE.SRGBColorSpace;
    scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex })));
    sceneRef.current = { scene, camera, renderer };

    const animate = () => {
      sceneRef.current.animId = requestAnimationFrame(animate);
      const phi = THREE.MathUtils.degToRad(90 - lat.current);
      const theta = THREE.MathUtils.degToRad(lon.current);
      camera.lookAt(new THREE.Vector3(500 * Math.sin(phi) * Math.cos(theta), 500 * Math.cos(phi), 500 * Math.sin(phi) * Math.sin(theta)));
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(sceneRef.current.animId);
      sceneRef.current.renderer?.dispose();
      if (container && sceneRef.current.renderer && container.contains(sceneRef.current.renderer.domElement))
        container.removeChild(sceneRef.current.renderer.domElement);
    };
  }, [imageUrl]);

  useEffect(() => { rebuildSprites(); }, [rebuildSprites]);

  // ── Mouse events ───────────────────────────────────────────────────────────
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
    const onWheel = (e) => {
      fov.current = Math.max(30, Math.min(100, fov.current + e.deltaY * 0.05));
      if (sceneRef.current.camera) { sceneRef.current.camera.fov = fov.current; sceneRef.current.camera.updateProjectionMatrix(); }
    };
    const onClick = (e) => {
      if (hasDragged.current) return;
      const { camera } = sceneRef.current;
      if (!camera) return;
      const rect = container.getBoundingClientRect();
      const mouse = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(mouse, camera);

      // Click on existing sprite?
      const hits = raycaster.intersectObjects(spriteMeshes.current);
      if (hits.length > 0) {
        setSelected(hits[0].object.userData.idx);
        setPlacing(false);
        return;
      }

      if (placing) {
        const dir = raycaster.ray.direction.clone().normalize();
        const yaw = Math.round(THREE.MathUtils.radToDeg(Math.atan2(dir.x, dir.z)));
        const pitch = Math.round(THREE.MathUtils.radToDeg(Math.asin(dir.y)));
        // Add new pin with defaults
        onChange([...hotspots, { label: 'Nuovo punto', description: '', link_url: '', link_label: '', yaw, pitch }]);
        setSelected(hotspots.length); // select the newly created
        setPlacing(false);
      } else {
        setSelected(null);
      }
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
  }, [placing, hotspots, onChange]);

  // ── Field update helpers ───────────────────────────────────────────────────
  const updateField = (field, value) => {
    onChange(hotspots.map((h, i) => i === selected ? { ...h, [field]: value } : h));
  };
  const deleteSelected = () => {
    onChange(hotspots.filter((_, i) => i !== selected));
    setSelected(null);
  };

  const sel = selected !== null ? hotspots[selected] : null;

  return (
    <div className="flex flex-col gap-4">
      {/* 3D viewer */}
      <div className="relative rounded-2xl overflow-hidden border border-border bg-black" style={{ height: 340 }}>
        <div ref={containerRef} className="w-full h-full" style={{ cursor: placing ? 'crosshair' : 'grab' }} />

        <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
          <span className="text-white/70 text-xs bg-black/40 backdrop-blur-sm px-2.5 py-1 rounded-full">
            {placing ? 'Clicca nel punto della scena' : 'Trascina per ruotare · scorri per zoom'}
          </span>
          <span className="text-white/60 text-xs bg-black/40 backdrop-blur-sm px-2.5 py-1 rounded-full">
            {hotspots.length} pin
          </span>
        </div>

        <div className="absolute bottom-3 left-3">
          <Button
            type="button" size="sm"
            onClick={() => { setPlacing(p => !p); setSelected(null); }}
            className={placing ? 'bg-yellow-400 hover:bg-yellow-500 text-black shadow-lg' : 'bg-amber-500 hover:bg-amber-600 shadow-lg'}
          >
            {placing
              ? <><Crosshair className="w-3.5 h-3.5 mr-1.5" />Annulla</>
              : <><MousePointer className="w-3.5 h-3.5 mr-1.5" />Aggiungi pin info</>}
          </Button>
        </div>
      </div>

      {/* Selected pin editor */}
      {sel && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-amber-500 flex items-center justify-center">
                <Info className="w-3.5 h-3.5 text-white" />
              </div>
              <p className="text-sm font-semibold text-amber-900">Pin {selected + 1}</p>
            </div>
            <div className="flex gap-1">
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={deleteSelected}>
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground" onClick={() => setSelected(null)}>
                <X className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs">Etichetta *</Label>
            <Input value={sel.label || ''} onChange={e => updateField('label', e.target.value)} placeholder="Es. Colonna romana" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Descrizione</Label>
            <Textarea value={sel.description || ''} onChange={e => updateField('description', e.target.value)} rows={2} placeholder="Testo mostrato nel popup..." />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">URL approfondimento</Label>
              <Input value={sel.link_url || ''} onChange={e => updateField('link_url', e.target.value)} placeholder="https://..." />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Testo link</Label>
              <Input value={sel.link_label || ''} onChange={e => updateField('link_label', e.target.value)} placeholder="Scopri di più" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Yaw (°)</Label>
              <Input type="number" value={sel.yaw || 0} onChange={e => updateField('yaw', Number(e.target.value))} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Pitch (°)</Label>
              <Input type="number" value={sel.pitch || 0} onChange={e => updateField('pitch', Number(e.target.value))} />
            </div>
          </div>
        </div>
      )}

      {/* Pin list */}
      {hotspots.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">Pin aggiunti</p>
          <div className="space-y-1">
            {hotspots.map((h, i) => (
              <div
                key={i}
                onClick={() => { setSelected(i); setPlacing(false); }}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border cursor-pointer transition-colors ${
                  selected === i ? 'bg-amber-50 border-amber-300' : 'bg-muted/40 border-border hover:bg-muted'
                }`}
              >
                <div className="w-7 h-7 rounded-full bg-amber-500/20 flex items-center justify-center flex-shrink-0">
                  <Info className="w-4 h-4 text-amber-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{h.label || 'Senza nome'}</p>
                  <p className="text-xs text-muted-foreground">Yaw {h.yaw}° · Pitch {h.pitch}°</p>
                </div>
                <button
                  type="button"
                  onClick={e => { e.stopPropagation(); onChange(hotspots.filter((_, j) => j !== i)); if (selected === i) setSelected(null); }}
                  className="p-1 rounded hover:bg-destructive/10 text-destructive opacity-50 hover:opacity-100 transition-opacity"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}