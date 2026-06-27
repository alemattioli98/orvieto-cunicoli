import React, { useState, useRef, useEffect, useCallback } from 'react';
import * as THREE from 'three';
import { Plus, Trash2, Eye, Clock, CheckCircle2, MapPin, Navigation } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

/**
 * Step 1: set arrival view (first step, required — "what you see when you arrive")
 * Step 2: add sequence steps (optional animated path after arrival)
 *
 * sequence = [{ yaw, pitch, duration_ms }, ...]
 * The first item IS the arrival view.
 */
export default function ViewSequenceEditor({ panorama, sourceTitle = 'questa scena', sequence = [], onChange }) {
  const containerRef = useRef(null);
  const rendererRef = useRef(null);
  const animIdRef = useRef(null);
  const lonRef = useRef(sequence[0]?.yaw ?? 0);
  const latRef = useRef(sequence[0]?.pitch ?? 0);
  const isDragging = useRef(false);
  const prevMouse = useRef({ x: 0, y: 0 });
  const previewTimers = useRef([]);

  const [liveYaw, setLiveYaw] = useState(sequence[0]?.yaw ?? 0);
  const [livePitch, setLivePitch] = useState(sequence[0]?.pitch ?? 0);
  const [previewing, setPreviewing] = useState(false);
  const [justCaptured, setJustCaptured] = useState(null); // 'arrival' | 'step'
  const [activeTab, setActiveTab] = useState('arrival'); // 'arrival' | 'sequence'

  const arrivalStep = sequence[0] || null;
  const sequenceSteps = sequence.slice(1); // steps after arrival

  // Mount 360° viewer
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !panorama?.image_url) return;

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
    const tex = new THREE.TextureLoader().load(panorama.image_url);
    tex.colorSpace = THREE.SRGBColorSpace;
    scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex })));

    // Set initial camera from sequence[0] if exists
    if (sequence[0]) {
      lonRef.current = sequence[0].yaw;
      latRef.current = sequence[0].pitch;
    }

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
  }, [panorama?.image_url]); // eslint-disable-line

  const animateTo = useCallback((targetYaw, targetPitch, durationMs) => {
    const startYaw = lonRef.current;
    const startPitch = latRef.current;
    const startTime = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      lonRef.current = startYaw + (targetYaw - startYaw) * ease;
      latRef.current = startPitch + (targetPitch - startPitch) * ease;
      setLiveYaw(Math.round(lonRef.current));
      setLivePitch(Math.round(latRef.current));
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, []);

  // ── Arrival view ─────────────────────────────────────────────────────────
  const captureArrival = () => {
    const yaw = Math.round(lonRef.current);
    const pitch = Math.round(latRef.current);
    const newArrival = { yaw, pitch, duration_ms: arrivalStep?.duration_ms ?? 2000 };
    onChange([newArrival, ...sequenceSteps]);
    setJustCaptured('arrival');
    setTimeout(() => setJustCaptured(null), 1200);
  };

  // ── Sequence steps ────────────────────────────────────────────────────────
  const captureStep = () => {
    const yaw = Math.round(lonRef.current);
    const pitch = Math.round(latRef.current);
    const step = { yaw, pitch, duration_ms: 2000 };
    onChange([...(arrivalStep ? [arrivalStep] : []), ...sequenceSteps, step]);
    setJustCaptured('step');
    setTimeout(() => setJustCaptured(null), 1200);
  };

  const updateSequenceStep = (idx, key, value) => {
    const updated = sequenceSteps.map((s, i) => i === idx ? { ...s, [key]: value } : s);
    onChange([...(arrivalStep ? [arrivalStep] : []), ...updated]);
  };

  const deleteSequenceStep = (idx) => {
    const updated = sequenceSteps.filter((_, i) => i !== idx);
    onChange([...(arrivalStep ? [arrivalStep] : []), ...updated]);
  };

  const moveStep = (idx, dir) => {
    const next = idx + dir;
    if (next < 0 || next >= sequenceSteps.length) return;
    const arr = [...sequenceSteps];
    [arr[idx], arr[next]] = [arr[next], arr[idx]];
    onChange([...(arrivalStep ? [arrivalStep] : []), ...arr]);
  };

  const runPreview = () => {
    if (previewing || sequence.length === 0) return;
    setPreviewing(true);
    previewTimers.current.forEach(clearTimeout);
    previewTimers.current = [];
    let elapsed = 0;
    sequence.forEach((step) => {
      const t = setTimeout(() => animateTo(step.yaw, step.pitch, 800), elapsed);
      previewTimers.current.push(t);
      elapsed += (step.duration_ms || 2000) + 900;
    });
    const done = setTimeout(() => setPreviewing(false), elapsed);
    previewTimers.current.push(done);
  };

  if (!panorama?.image_url) return null;

  return (
    <div className="space-y-3">
      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-muted rounded-lg">
        <button
          type="button"
          onClick={() => setActiveTab('arrival')}
          className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
            activeTab === 'arrival'
              ? 'bg-white shadow text-foreground'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <MapPin className="w-3.5 h-3.5" />
          Vista di arrivo
          {arrivalStep && <span className="w-1.5 h-1.5 rounded-full bg-green-500 ml-0.5" />}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('sequence')}
          className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
            activeTab === 'sequence'
              ? 'bg-white shadow text-foreground'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Navigation className="w-3.5 h-3.5" />
          Sequenza animata
          {sequenceSteps.length > 0 && (
            <span className="bg-primary/15 text-primary text-[10px] font-bold px-1.5 rounded-full ml-0.5">
              {sequenceSteps.length}
            </span>
          )}
        </button>
      </div>

      {/* Viewer */}
      <div className="relative rounded-xl overflow-hidden border border-border bg-black" style={{ height: 250 }}>
        <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

        {/* Crosshair */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-6 h-6 rounded-full border-2 border-white/70 flex items-center justify-center shadow-[0_0_8px_rgba(0,0,0,0.5)]">
            <div className="w-1.5 h-1.5 rounded-full bg-white" />
          </div>
        </div>

        {/* Live coords */}
        <div className="absolute bottom-2 left-2 flex gap-1.5 pointer-events-none">
          <span className="text-[11px] font-mono text-white/80 bg-black/60 px-2 py-0.5 rounded-full">
            Y <span className="text-blue-700 dark:text-blue-300 font-bold">{liveYaw}°</span>
          </span>
          <span className="text-[11px] font-mono text-white/80 bg-black/60 px-2 py-0.5 rounded-full">
            P <span className="text-blue-700 dark:text-blue-300 font-bold">{livePitch}°</span>
          </span>
        </div>

        {/* Scene name + arrival hint */}
        <div className="absolute top-2 left-2 pointer-events-none flex items-center gap-1.5">
          <span className="text-[11px] text-white/70 bg-black/50 px-2 py-0.5 rounded-full">{panorama.title}</span>
          {activeTab === 'arrival' && arrivalStep && (
            <span className="text-[11px] text-green-300 bg-green-900/70 px-2 py-0.5 rounded-full flex items-center gap-1">
              <MapPin className="w-2.5 h-2.5" /> Arrivo impostato
            </span>
          )}
        </div>

        {/* Capture feedback */}
        {justCaptured && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="bg-green-500/90 text-white rounded-xl px-4 py-2 flex items-center gap-2 text-sm font-semibold shadow-lg">
              <CheckCircle2 className="w-4 h-4" />
              {justCaptured === 'arrival' ? 'Vista di arrivo salvata!' : 'Passo aggiunto!'}
            </div>
          </div>
        )}
      </div>

      {/* Tab content */}
      {activeTab === 'arrival' && (
        <div className="space-y-3">
          <div className="rounded-xl border border-border bg-card p-3 space-y-2">
            <p className="text-xs text-muted-foreground leading-relaxed">
              Orienta la camera sulla <strong>prima cosa che si vede</strong> arrivando in <strong>"{panorama.title}"</strong> da <strong>"{sourceTitle}"</strong>, poi premi il pulsante.
            </p>
            {arrivalStep && (
              <div className="flex items-center gap-2 text-xs bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2">
                <CheckCircle2 className="w-4 h-4 text-green-500 flex-shrink-0" />
                <span className="text-emerald-700 dark:text-emerald-300">
                  Vista salvata: <strong>Yaw {arrivalStep.yaw}° · Pitch {arrivalStep.pitch}°</strong>
                </span>
                <button
                  type="button"
                  onClick={() => animateTo(arrivalStep.yaw, arrivalStep.pitch, 600)}
                  className="ml-auto text-green-600 hover:text-emerald-700 dark:text-emerald-300 underline text-[11px]"
                >
                  Mostra
                </button>
              </div>
            )}
            <Button
              type="button"
              size="sm"
              onClick={captureArrival}
              className="w-full gap-1.5 bg-green-600 hover:bg-green-700 text-white"
            >
              <MapPin className="w-3.5 h-3.5" />
              {arrivalStep ? 'Aggiorna vista di arrivo' : 'Imposta come vista di arrivo'}
            </Button>
          </div>
        </div>
      )}

      {activeTab === 'sequence' && (
        <div className="space-y-2">
          {!arrivalStep && (
            <div className="text-xs text-amber-700 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
              Prima imposta una <strong>Vista di arrivo</strong> per abilitare la sequenza.
            </div>
          )}

          {arrivalStep && (
            <>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Aggiungi i movimenti di camera che avvengono <strong>dopo l'arrivo</strong>: orienta la vista e premi <strong>+ Aggiungi passo</strong>.
              </p>

              <div className="flex gap-2">
                <Button
                  type="button" size="sm"
                  onClick={captureStep}
                  className="flex-1 gap-1.5 bg-primary hover:bg-primary/90 text-white"
                >
                  <Plus className="w-3.5 h-3.5" /> Aggiungi passo
                </Button>
                {sequence.length >= 2 && (
                  <Button
                    type="button" size="sm" variant="outline"
                    onClick={runPreview}
                    disabled={previewing}
                    className="gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    {previewing ? 'In corso...' : 'Anteprima'}
                  </Button>
                )}
              </div>

              {sequenceSteps.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-border bg-muted/20 py-5 px-3 text-center gap-1.5">
                  <Navigation className="w-5 h-5 text-muted-foreground/40" />
                  <p className="text-xs text-muted-foreground">Nessun passo. La camera si fermerà sulla vista di arrivo.</p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {/* show arrival as step 0 (read-only reference) */}
                  <div className="flex items-center gap-2 px-2.5 py-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10/60">
                    <div className="w-5 h-5 rounded-full bg-green-500 text-white text-[10px] font-bold flex items-center justify-center flex-shrink-0">▶</div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">Arrivo → Yaw {arrivalStep.yaw}° · Pitch {arrivalStep.pitch}°</p>
                    </div>
                  </div>

                  {sequenceSteps.map((step, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2 p-2.5 rounded-xl border border-border bg-card group hover:border-blue-500/40 transition-colors"
                    >
                      <div className="flex flex-col items-center gap-0.5 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => animateTo(step.yaw, step.pitch, 600)}
                          title="Vai a questa vista"
                          className="w-5 h-5 rounded-full bg-primary/15 hover:bg-primary/30 text-primary text-[10px] font-bold flex items-center justify-center transition-colors"
                        >
                          {idx + 1}
                        </button>
                        <button type="button" onClick={() => moveStep(idx, -1)} disabled={idx === 0}
                          className="text-muted-foreground hover:text-foreground disabled:opacity-20 transition-opacity">
                          <svg width="10" height="10" viewBox="0 0 10 10"><path d="M2 7 L5 3 L8 7" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round"/></svg>
                        </button>
                        <button type="button" onClick={() => moveStep(idx, 1)} disabled={idx === sequenceSteps.length - 1}
                          className="text-muted-foreground hover:text-foreground disabled:opacity-20 transition-opacity">
                          <svg width="10" height="10" viewBox="0 0 10 10"><path d="M2 3 L5 7 L8 3" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round"/></svg>
                        </button>
                      </div>

                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex gap-1">
                          <div className="flex-1">
                            <p className="text-[9px] text-muted-foreground mb-0.5">Yaw</p>
                            <Input type="number" value={step.yaw}
                              onChange={e => updateSequenceStep(idx, 'yaw', Number(e.target.value))}
                              className="h-6 text-xs px-1.5" />
                          </div>
                          <div className="flex-1">
                            <p className="text-[9px] text-muted-foreground mb-0.5">Pitch</p>
                            <Input type="number" value={step.pitch}
                              onChange={e => updateSequenceStep(idx, 'pitch', Number(e.target.value))}
                              className="h-6 text-xs px-1.5" />
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <Clock className="w-3 h-3 text-muted-foreground flex-shrink-0" />
                          <Input type="number" value={step.duration_ms} min={500} step={500}
                            onChange={e => updateSequenceStep(idx, 'duration_ms', Number(e.target.value))}
                            className="h-6 text-xs px-1.5 flex-1" />
                          <span className="text-[9px] text-muted-foreground flex-shrink-0">ms</span>
                        </div>
                      </div>

                      <button type="button" onClick={() => deleteSequenceStep(idx)}
                        className="opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:bg-destructive/10 rounded p-0.5 flex-shrink-0 mt-0.5">
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}

                  {sequenceSteps.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onChange(arrivalStep ? [arrivalStep] : [])}
                      className="text-[10px] text-destructive hover:text-destructive/80 bg-destructive/10 hover:bg-destructive/20 px-2 py-0.5 rounded-full transition-colors"
                    >
                      Cancella tutta la sequenza
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}