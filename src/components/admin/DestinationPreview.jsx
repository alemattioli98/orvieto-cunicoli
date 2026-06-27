import React, { useRef, useEffect, useState, useCallback } from 'react';
import * as THREE from 'three';
import { RotateCcw } from 'lucide-react';

/**
 * Interactive 360° mini-viewer.
 * - If onChange is provided: draggable, reports live yaw/pitch back.
 * - If onChange is null/undefined: read-only, no drag.
 */
export default function DestinationPreview({ panorama, targetYaw = 0, targetPitch = 0, onChange }) {
  const containerRef = useRef(null);
  const rendererRef = useRef(null);
  const animIdRef = useRef(null);
  const cameraRef = useRef(null);

  const lon = useRef(targetYaw);
  const lat = useRef(targetPitch);
  const isDragging = useRef(false);
  const prevMouse = useRef({ x: 0, y: 0 });
  const onChangeRef = useRef(onChange);
  const reportTimer = useRef(null);

  const [liveYaw, setLiveYaw] = useState(targetYaw);
  const [livePitch, setLivePitch] = useState(targetPitch);

  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);

  // Sync camera position when targetYaw/targetPitch change from outside
  useEffect(() => {
    lon.current = targetYaw;
    lat.current = targetPitch;
    setLiveYaw(Math.round(targetYaw));
    setLivePitch(Math.round(targetPitch));
  }, [targetYaw, targetPitch]);

  const reportNow = useCallback(() => {
    const y = Math.round(lon.current);
    const p = Math.round(lat.current);
    setLiveYaw(y);
    setLivePitch(p);
    onChangeRef.current?.({ target_yaw: y, target_pitch: p });
  }, []);

  // Mount Three.js scene once per panorama image
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !panorama?.image_url) return;

    // Cleanup previous renderer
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
    cameraRef.current = camera;

    const geo = new THREE.SphereGeometry(500, 60, 40);
    geo.scale(-1, 1, 1);
    const tex = new THREE.TextureLoader().load(panorama.image_url);
    tex.colorSpace = THREE.SRGBColorSpace;
    scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex })));

    const animate = () => {
      animIdRef.current = requestAnimationFrame(animate);
      const phi = THREE.MathUtils.degToRad(90 - lat.current);
      const theta = THREE.MathUtils.degToRad(lon.current);
      camera.lookAt(
        500 * Math.sin(phi) * Math.cos(theta),
        500 * Math.cos(phi),
        500 * Math.sin(phi) * Math.sin(theta)
      );
      renderer.render(scene, camera);
    };
    animate();

    // Drag handlers
    const onDown = (e) => {
      if (!onChangeRef.current) return;
      isDragging.current = true;
      prevMouse.current = { x: e.clientX, y: e.clientY };
      e.preventDefault();
    };
    const onMove = (e) => {
      if (!isDragging.current || !onChangeRef.current) return;
      const dx = e.clientX - prevMouse.current.x;
      const dy = e.clientY - prevMouse.current.y;
      lon.current -= dx * 0.2;
      lat.current = Math.max(-85, Math.min(85, lat.current + dy * 0.2));
      prevMouse.current = { x: e.clientX, y: e.clientY };
      // Update display live
      setLiveYaw(Math.round(lon.current));
      setLivePitch(Math.round(lat.current));
      clearTimeout(reportTimer.current);
      reportTimer.current = setTimeout(reportNow, 80);
    };
    const onUp = () => {
      if (!onChangeRef.current) return;
      isDragging.current = false;
      clearTimeout(reportTimer.current);
      reportNow();
    };

    renderer.domElement.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);

    return () => {
      cancelAnimationFrame(animIdRef.current);
      clearTimeout(reportTimer.current);
      renderer.dispose();
      if (container.contains(renderer.domElement)) container.removeChild(renderer.domElement);
      renderer.domElement.removeEventListener('mousedown', onDown);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [panorama?.image_url]); // eslint-disable-line

  const reset = () => {
    lon.current = 0;
    lat.current = 0;
    reportNow();
  };

  if (!panorama) return null;

  const readonly = !onChange;
  const needleRot = ((liveYaw % 360) + 360) % 360;

  return (
    <div className="relative w-full h-full rounded-xl overflow-hidden">
      <div
        ref={containerRef}
        className={`w-full h-full ${readonly ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'}`}
      />

      {/* Top gradient */}
      <div
        className="absolute top-0 inset-x-0 flex items-start justify-between px-3 py-2.5 pointer-events-none"
        style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0.75) 0%, transparent 100%)' }}
      >
        <div>
          <p className="text-white/90 text-xs font-semibold truncate max-w-[160px]">{panorama.title}</p>
          {!readonly && <p className="text-white/45 text-[10px] mt-0.5">Trascina per orientare</p>}
          {readonly && <p className="text-white/40 text-[10px] mt-0.5">Sola lettura</p>}
        </div>
        {/* Compass */}
        <div className="flex flex-col items-center gap-0.5">
          <div
            className="w-7 h-7 rounded-full bg-black/50 backdrop-blur-sm border border-white/20 flex items-center justify-center"
          >
            <svg width="14" height="14" viewBox="0 0 14 14">
              <g transform={`rotate(${needleRot}, 7, 7)`}>
                <polygon points="7,1 9,8 7,7 5,8" fill="#ef4444" />
                <polygon points="7,13 9,6 7,7 5,6" fill="white" opacity="0.6" />
              </g>
            </svg>
          </div>
          <span className="text-white/50 text-[8px]">{needleRot}°</span>
        </div>
      </div>

      {/* Crosshair */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="w-6 h-6 rounded-full border-2 border-white/50 flex items-center justify-center">
          <div className="w-1 h-1 rounded-full bg-white/90" />
        </div>
      </div>

      {/* Bottom bar */}
      <div
        className="absolute bottom-0 inset-x-0 flex items-center justify-between px-3 py-2"
        style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.75) 0%, transparent 100%)' }}
      >
        <div className="flex items-center gap-2">
          <span className="text-white/70 text-[11px] font-mono bg-black/40 px-2 py-0.5 rounded-full">
            Yaw <span className="text-blue-700 dark:text-blue-300 font-bold">{liveYaw}°</span>
          </span>
          <span className="text-white/70 text-[11px] font-mono bg-black/40 px-2 py-0.5 rounded-full">
            Pitch <span className="text-blue-700 dark:text-blue-300 font-bold">{livePitch}°</span>
          </span>
        </div>
        {!readonly && (
          <button
            type="button"
            onClick={reset}
            className="flex items-center gap-1 text-white/60 hover:text-white text-[11px] bg-black/40 hover:bg-black/60 px-2.5 py-1 rounded-full border border-white/10 hover:border-white/30 transition-all"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
        )}
      </div>
    </div>
  );
}