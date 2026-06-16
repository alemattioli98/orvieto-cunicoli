import React, { useRef, useEffect, useState, useCallback } from 'react';
import * as THREE from 'three';

// ── Tunables for the Street View-style transition ──────────────────────────
const SPHERE_RADIUS = 500;
const APPROACH_STEP = 0.021;   // approach speed (≈48 frames ≈0.8s)
const SETTLE_STEP = 0.030;     // settle speed   (≈34 frames ≈0.55s)
const DOLLY_MAX = 230;         // how far the camera glides forward (of 500)
const FOV_NARROW = 14;         // extra zoom-in during the approach (deg)
const SWAP_AT = 0.45;          // fraction of approach when the scene crossfades
const CROSSFADE_STEP = 0.07;   // new-texture fade-in per frame
const DAMP = 0.085;            // idle camera damping

// Easing
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

// Shortest-path angular interpolation (degrees) so we never spin the long way
const lerpAngle = (a, b, t) => {
  const d = (((b - a) % 360) + 540) % 360 - 180;
  return a + d * t;
};

export default function PanoramaViewer({
  imageUrl,
  hotspots = [],
  infoHotspots = [],
  onHotspotClick,
  onInfoHotspotClick,
  initialYaw = 0,
  initialPitch = 0,
  gyroEnabled = false,
  onViewChange,
  preloadedTextures = {},
  zoomRef = null,
}) {
  const containerRef = useRef(null);
  const rendererRef = useRef(null);
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const animIdRef = useRef(null);
  const meshRef = useRef(null);
  const oldMeshRef = useRef(null);

  const lon = useRef(initialYaw);
  const lat = useRef(initialPitch);
  const targetLon = useRef(initialYaw);
  const targetLat = useRef(initialPitch);
  const fov = useRef(75);
  const targetFov = useRef(75);
  const dolly = useRef(0);            // forward camera offset (Street View glide)

  const isDragging = useRef(false);
  const hasDragged = useRef(false);
  const prevMouse = useRef({ x: 0, y: 0 });
  const touchDist = useRef(0);
  const transitionRef = useRef(null);
  const gyroRef = useRef({ alpha: 0, beta: 0, active: false });

  // Keep callbacks/data current without remounting the renderer
  const onHotspotClickRef = useRef(onHotspotClick);
  const onInfoHotspotClickRef = useRef(onInfoHotspotClick);
  const onViewChangeRef = useRef(onViewChange);
  const hotspotsRef = useRef(hotspots);
  const infoHotspotsRef = useRef(infoHotspots);

  useEffect(() => { onHotspotClickRef.current = onHotspotClick; }, [onHotspotClick]);
  useEffect(() => { onInfoHotspotClickRef.current = onInfoHotspotClick; }, [onInfoHotspotClick]);
  useEffect(() => { onViewChangeRef.current = onViewChange; }, [onViewChange]);
  useEffect(() => { hotspotsRef.current = hotspots; }, [hotspots]);
  useEffect(() => { infoHotspotsRef.current = infoHotspots; }, [infoHotspots]);

  const [navProjected, setNavProjected] = useState([]);
  const [infoProjected, setInfoProjected] = useState([]);
  const [transitioning, setTransitioning] = useState(false);

  // yaw/pitch (deg) → world position on the sphere
  const spherePos = (yawDeg, pitchDeg, r = SPHERE_RADIUS - 10) => {
    const yaw = THREE.MathUtils.degToRad(yawDeg);
    const pitch = THREE.MathUtils.degToRad(pitchDeg);
    return new THREE.Vector3(
      r * Math.cos(pitch) * Math.sin(yaw),
      r * Math.sin(pitch),
      r * Math.cos(pitch) * Math.cos(yaw)
    );
  };

  // 3D world → 2D screen
  const project2D = (worldPos, camera, W, H) => {
    const v = worldPos.clone().project(camera);
    return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H, visible: v.z < 1 };
  };

  // ── Mount Three.js once ───────────────────────────────────────────────────
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, container.clientWidth / container.clientHeight, 0.1, 1100);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    sceneRef.current = scene;
    cameraRef.current = camera;
    rendererRef.current = renderer;

    const inTransition = () => !!transitionRef.current;

    // ── Pointer / touch ──
    const onMouseDown = (e) => {
      if (inTransition()) return;
      isDragging.current = true;
      hasDragged.current = false;
      prevMouse.current = { x: e.clientX, y: e.clientY };
    };
    const onMouseMove = (e) => {
      if (!isDragging.current || inTransition()) return;
      const dx = e.clientX - prevMouse.current.x;
      const dy = e.clientY - prevMouse.current.y;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) hasDragged.current = true;
      lon.current -= dx * 0.18;
      lat.current = Math.max(-85, Math.min(85, lat.current + dy * 0.18));
      targetLon.current = lon.current;
      targetLat.current = lat.current;
      prevMouse.current = { x: e.clientX, y: e.clientY };
    };
    const onMouseUp = () => { isDragging.current = false; };

    const onWheel = (e) => {
      if (!inTransition())
        targetFov.current = Math.max(30, Math.min(100, targetFov.current + e.deltaY * 0.05));
    };

    const onTouchStart = (e) => {
      if (inTransition()) return;
      if (e.touches.length === 1) {
        isDragging.current = true;
        hasDragged.current = false;
        prevMouse.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      } else if (e.touches.length === 2) {
        touchDist.current = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
      }
    };
    const onTouchMove = (e) => {
      e.preventDefault();
      if (inTransition()) return;
      if (e.touches.length === 1 && isDragging.current) {
        const dx = e.touches[0].clientX - prevMouse.current.x;
        const dy = e.touches[0].clientY - prevMouse.current.y;
        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) hasDragged.current = true;
        lon.current -= dx * 0.18;
        lat.current = Math.max(-85, Math.min(85, lat.current + dy * 0.18));
        targetLon.current = lon.current;
        targetLat.current = lat.current;
        prevMouse.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      } else if (e.touches.length === 2) {
        const d = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        targetFov.current = Math.max(30, Math.min(100, targetFov.current + (touchDist.current - d) * 0.1));
        touchDist.current = d;
      }
    };
    const onTouchEnd = () => { isDragging.current = false; };

    const onResize = () => {
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };

    container.addEventListener('mousedown', onMouseDown);
    container.addEventListener('mousemove', onMouseMove);
    container.addEventListener('mouseup', onMouseUp);
    container.addEventListener('mouseleave', onMouseUp);
    container.addEventListener('wheel', onWheel, { passive: true });
    container.addEventListener('touchstart', onTouchStart, { passive: true });
    container.addEventListener('touchmove', onTouchMove, { passive: false });
    container.addEventListener('touchend', onTouchEnd);
    window.addEventListener('resize', onResize);

    // ── Render loop ──
    let frameCount = 0;
    const animate = () => {
      animIdRef.current = requestAnimationFrame(animate);
      frameCount++;

      // Gyro overrides manual look
      if (gyroRef.current.active && !transitionRef.current) {
        lon.current = gyroRef.current.alpha;
        lat.current = Math.max(-85, Math.min(85, gyroRef.current.beta));
        targetLon.current = lon.current;
        targetLat.current = lat.current;
      }

      const tr = transitionRef.current;
      if (tr) {
        // ── Phase 1: approach — turn toward the arrow + glide forward + zoom ──
        if (tr.phase === 'approach') {
          tr.t = Math.min(1, tr.t + APPROACH_STEP);
          const e = easeInOut(tr.t);
          lon.current = lerpAngle(tr.startLon, tr.targetLon, e);
          lat.current = tr.startLat + (tr.targetLat - tr.startLat) * e;
          fov.current = tr.startFov - FOV_NARROW * e;
          dolly.current = DOLLY_MAX * e;

          // Crossfade the destination in mid-glide so we "arrive" into it
          if (!tr.swapped && tr.t >= SWAP_AT) {
            tr.swapped = true;
            onHotspotClickRef.current?.(tr.hotspot);
          }
          if (tr.t >= 1) {
            transitionRef.current = {
              phase: 'settle',
              t: 0,
              dollyStart: dolly.current,
              fovStart: fov.current,
              lon: lon.current,
              lat: lat.current,
              viewSequence: tr.viewSequence,
            };
          }
        // ── Phase 2: settle — decelerate to a stop, ease zoom back to normal ──
        } else if (tr.phase === 'settle') {
          tr.t = Math.min(1, tr.t + SETTLE_STEP);
          const e = easeOut(tr.t);
          lon.current = tr.lon;
          lat.current = tr.lat;
          dolly.current = tr.dollyStart * (1 - e);
          fov.current = tr.fovStart + (75 - tr.fovStart) * e;
          if (tr.t >= 1) {
            dolly.current = 0;
            fov.current = 75;
            targetFov.current = 75;
            const seq = tr.viewSequence;
            transitionRef.current = null;
            setTransitioning(false);
            if (seq && seq.length > 0) playSequence(seq);
          }
        }
        targetLon.current = lon.current;
        targetLat.current = lat.current;
      } else {
        // Idle damping toward target orientation
        if (!isDragging.current && !gyroRef.current.active) {
          lon.current += (targetLon.current - lon.current) * DAMP;
          lat.current += (targetLat.current - lat.current) * DAMP;
        }
        fov.current += (targetFov.current - fov.current) * 0.1;
      }

      camera.fov = fov.current;
      camera.updateProjectionMatrix();

      // Crossfade old → new texture
      const nm = meshRef.current;
      const om = oldMeshRef.current;
      if (nm && nm.material.opacity < 1) {
        nm.material.opacity = Math.min(1, nm.material.opacity + CROSSFADE_STEP);
        if (om) {
          om.material.opacity = Math.max(0, 1 - nm.material.opacity);
          if (om.material.opacity <= 0) {
            scene.remove(om);
            om.material.dispose();
            om.geometry.dispose();
            oldMeshRef.current = null;
          }
        }
      }

      // Aim the camera (with forward dolly for the glide-through feel)
      const phi = THREE.MathUtils.degToRad(90 - lat.current);
      const theta = THREE.MathUtils.degToRad(lon.current);
      const dir = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta),
        Math.cos(phi),
        Math.sin(phi) * Math.sin(theta)
      );
      camera.position.copy(dir.clone().multiplyScalar(dolly.current));
      camera.lookAt(camera.position.clone().add(dir.multiplyScalar(SPHERE_RADIUS)));

      onViewChangeRef.current?.(lon.current, lat.current);

      // Project hotspots every 3 frames (skip while transitioning — they're hidden)
      if (frameCount % 3 === 0 && !transitionRef.current) {
        const W = container.clientWidth, H = container.clientHeight;
        setNavProjected(
          (hotspotsRef.current || []).map((hs, i) => ({
            ...hs, ...project2D(spherePos(hs.yaw || 0, hs.pitch || 0), camera, W, H), i,
          }))
        );
        setInfoProjected(
          (infoHotspotsRef.current || []).map((hs, i) => ({
            ...hs, ...project2D(spherePos(hs.yaw || 0, hs.pitch || 0), camera, W, H), i,
          }))
        );
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animIdRef.current);
      container.removeEventListener('mousedown', onMouseDown);
      container.removeEventListener('mousemove', onMouseMove);
      container.removeEventListener('mouseup', onMouseUp);
      container.removeEventListener('mouseleave', onMouseUp);
      container.removeEventListener('wheel', onWheel);
      container.removeEventListener('touchstart', onTouchStart);
      container.removeEventListener('touchmove', onTouchMove);
      container.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (container.contains(renderer.domElement)) container.removeChild(renderer.domElement);
    };
  }, []);

  // ── Swap texture on image change (crossfade) ───────────────────────────────
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || !imageUrl) return;

    const geo = new THREE.SphereGeometry(SPHERE_RADIUS, 64, 40);
    geo.scale(-1, 1, 1);

    const apply = (texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity: 0 });
      const mesh = new THREE.Mesh(geo, mat);
      const current = meshRef.current;
      if (current) {
        current.material.transparent = true;
        oldMeshRef.current = current;
      } else {
        mat.opacity = 1; // first scene appears instantly
      }
      meshRef.current = mesh;
      scene.add(mesh);
    };

    if (preloadedTextures[imageUrl]) {
      apply(preloadedTextures[imageUrl].clone());
    } else {
      new THREE.TextureLoader().load(imageUrl, apply);
    }
  }, [imageUrl]); // eslint-disable-line

  // ── Reset orientation only on a direct scene switch (not mid-transition) ───
  useEffect(() => {
    if (transitionRef.current) return; // the transition engine owns orientation
    lon.current = initialYaw;
    lat.current = initialPitch;
    targetLon.current = initialYaw;
    targetLat.current = initialPitch;
    dolly.current = 0;
  }, [imageUrl]); // eslint-disable-line

  // ── Gyroscope ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!gyroEnabled) { gyroRef.current.active = false; return; }
    let offset = null;
    const handler = (e) => {
      if (e.alpha == null) return;
      if (offset === null) offset = e.alpha;
      gyroRef.current.alpha = -(e.alpha - offset);
      gyroRef.current.beta = (e.beta || 0) - 90;
      gyroRef.current.active = true;
    };
    window.addEventListener('deviceorientation', handler);
    return () => { window.removeEventListener('deviceorientation', handler); gyroRef.current.active = false; };
  }, [gyroEnabled]);

  // ── Expose zoom controls ────────────────────────────────────────────────────
  useEffect(() => {
    if (!zoomRef) return;
    zoomRef.current = {
      zoomIn: () => { targetFov.current = Math.max(30, targetFov.current - 10); },
      zoomOut: () => { targetFov.current = Math.min(100, targetFov.current + 10); },
    };
  }, [zoomRef]);

  // ── Keyboard pan/zoom + double-click to look-and-zoom (Street View style) ───
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const PAN = 6, PITCH_CLAMP = 85;

    const onKeyDown = (e) => {
      if (transitionRef.current || gyroRef.current.active) return;
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || e.metaKey || e.ctrlKey || e.altKey) return;
      switch (e.key) {
        case 'ArrowLeft':  targetLon.current -= PAN; break;
        case 'ArrowRight': targetLon.current += PAN; break;
        case 'ArrowUp':    targetLat.current = Math.min(PITCH_CLAMP, targetLat.current + PAN); break;
        case 'ArrowDown':  targetLat.current = Math.max(-PITCH_CLAMP, targetLat.current - PAN); break;
        case '+': case '=': targetFov.current = Math.max(30, targetFov.current - 8); break;
        case '-': case '_': targetFov.current = Math.min(100, targetFov.current + 8); break;
        default: return;
      }
      e.preventDefault();
    };

    const onDblClick = (e) => {
      const camera = cameraRef.current;
      if (!camera || transitionRef.current || gyroRef.current.active) return;
      const rect = container.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(ndc, camera);
      const dir = raycaster.ray.direction.clone().normalize();
      const latDeg = THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1)));
      const lonDeg = THREE.MathUtils.radToDeg(Math.atan2(dir.z, dir.x));
      // pick the equivalent angle nearest the current heading so we never spin around
      const cur = lon.current;
      targetLon.current = cur + ((((lonDeg - cur) % 360) + 540) % 360 - 180);
      targetLat.current = Math.max(-PITCH_CLAMP, Math.min(PITCH_CLAMP, latDeg));
      targetFov.current = Math.max(30, targetFov.current - 22);
    };

    window.addEventListener('keydown', onKeyDown);
    container.addEventListener('dblclick', onDblClick);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      container.removeEventListener('dblclick', onDblClick);
    };
  }, []);

  // ── Scripted camera tour after arrival ──────────────────────────────────────
  const playSequence = useCallback((steps) => {
    if (!steps || steps.length === 0) return;
    let elapsed = 0;
    steps.forEach((step) => {
      setTimeout(() => {
        const startYaw = lon.current;
        const startPitch = lat.current;
        const startTime = performance.now();
        const dur = 900;
        const tick = (now) => {
          if (transitionRef.current) return; // a new navigation took over
          const t = Math.min(1, (now - startTime) / dur);
          const e = easeInOut(t);
          lon.current = startYaw + (step.yaw - startYaw) * e;
          lat.current = startPitch + (step.pitch - startPitch) * e;
          targetLon.current = lon.current;
          targetLat.current = lat.current;
          if (t < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }, elapsed);
      elapsed += (step.duration_ms || 2000) + 900;
    });
  }, []);

  // ── Click handlers ──────────────────────────────────────────────────────────
  const handleNavClick = useCallback((hs) => {
    if (transitionRef.current || hasDragged.current) return;
    const seq = hs.view_sequence;
    setTransitioning(true);
    transitionRef.current = {
      phase: 'approach',
      t: 0,
      swapped: false,
      hotspot: hs,
      startLon: lon.current,
      startLat: lat.current,
      startFov: fov.current,
      // Hotspot yaw is an atan2(dir.x, dir.z) world angle; the camera's lon uses
      // the complementary convention, so look-at requires lon = 90 − yaw.
      targetLon: 90 - (hs.yaw || 0),
      targetLat: hs.pitch || 0,
      viewSequence: seq && seq.length > 1 ? seq.slice(1) : [],
    };
  }, []);

  const handleInfoClick = useCallback((hs, e) => {
    e.stopPropagation();
    if (hasDragged.current) return;
    onInfoHotspotClickRef.current?.(hs, e.clientX, e.clientY);
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden cursor-grab active:cursor-grabbing"
      style={{ touchAction: 'none' }}
    >
      {/* Motion vignette — deepens the sense of travel during the glide */}
      <div
        className="absolute inset-0 pointer-events-none z-10 transition-opacity duration-300"
        style={{
          opacity: transitioning ? 1 : 0,
          background: 'radial-gradient(ellipse at center, transparent 35%, rgba(0,0,0,0.55) 100%)',
        }}
      />

      {/* Nav hotspots (hidden during the transition) */}
      {!transitioning && navProjected.map((hs) => hs.visible && (
        <button
          key={`nav-${hs.i}`}
          aria-label={`Vai a ${hs.target_title || 'scena collegata'}`}
          onMouseDown={(e) => { e.stopPropagation(); hasDragged.current = false; }}
          onClick={() => handleNavClick(hs)}
          className="absolute z-20 flex flex-col items-center gap-1.5 group cursor-pointer"
          style={{ left: hs.x, top: hs.y, transform: 'translate(-50%, -50%)' }}
        >
          <div className="
            relative w-14 h-14 rounded-full flex items-center justify-center
            bg-white/90 backdrop-blur-sm border-2 border-blue-400
            shadow-[0_0_0_4px_rgba(59,130,246,0.3),0_4px_20px_rgba(0,0,0,0.5)]
            group-hover:scale-110 group-hover:border-blue-300
            group-hover:shadow-[0_0_0_8px_rgba(59,130,246,0.4),0_4px_24px_rgba(0,0,0,0.6)]
            transition-all duration-200
          ">
            <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
              <polyline points="6,18 14,8 22,18" stroke="#2563eb" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="absolute inset-0 rounded-full border-2 border-blue-400 animate-ping opacity-40" />
          </div>
          {hs.target_title && (
            <div className="px-3 py-1 rounded-full text-xs font-semibold text-white whitespace-nowrap bg-blue-600/90 backdrop-blur-sm shadow-[0_2px_12px_rgba(0,0,0,0.5)] group-hover:bg-blue-500 transition-colors duration-200">
              {hs.target_title}
            </div>
          )}
        </button>
      ))}

      {/* Info hotspots (hidden during the transition) */}
      {!transitioning && infoProjected.map((hs) => hs.visible && (
        <button
          key={`info-${hs.i}`}
          aria-label={hs.label || 'Punto informativo'}
          onMouseDown={(e) => { e.stopPropagation(); hasDragged.current = false; }}
          onClick={(e) => handleInfoClick(hs, e)}
          className="absolute z-20 flex flex-col items-center gap-1.5 group cursor-pointer"
          style={{ left: hs.x, top: hs.y, transform: 'translate(-50%, -100%)' }}
        >
          <div className="flex flex-col items-center">
            <div className="
              relative w-11 h-11 rounded-full flex items-center justify-center
              bg-amber-400 border-2 border-white
              shadow-[0_0_0_3px_rgba(245,158,11,0.4),0_4px_16px_rgba(0,0,0,0.5)]
              group-hover:scale-110 group-hover:bg-amber-300
              group-hover:shadow-[0_0_0_6px_rgba(245,158,11,0.5),0_6px_20px_rgba(0,0,0,0.6)]
              transition-all duration-200
            ">
              <span className="text-white font-bold text-lg leading-none select-none">i</span>
              <span className="absolute inset-0 rounded-full border-2 border-amber-400 animate-ping opacity-40" />
            </div>
            <div className="w-0 h-0" style={{
              borderLeft: '6px solid transparent',
              borderRight: '6px solid transparent',
              borderTop: '10px solid #f59e0b',
              marginTop: '-1px',
            }} />
          </div>
          {hs.label && (
            <div className="px-3 py-1 rounded-full text-xs font-semibold text-white whitespace-nowrap bg-amber-700/90 backdrop-blur-sm shadow-[0_2px_12px_rgba(0,0,0,0.5)] group-hover:bg-amber-600 transition-colors duration-200 -mt-1">
              {hs.label}
            </div>
          )}
        </button>
      ))}
    </div>
  );
}
