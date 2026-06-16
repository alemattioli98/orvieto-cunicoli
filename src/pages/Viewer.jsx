import React, { useState, useEffect, useCallback, useRef } from 'react';
import * as THREE from 'three';
import { Panorama } from '@/api/panoramaService';
import { resolveAllMedia } from '@/lib/assets';
import { useQuery } from '@tanstack/react-query';
import PanoramaViewer from '../components/viewer/PanoramaViewer';
import LocationInfo from '../components/viewer/LocationInfo';
import TopBar from '../components/viewer/TopBar';
import Compass from '../components/viewer/Compass';
import InfoHotspotPopup from '../components/viewer/InfoHotspotPopup';
import SplashScreen from '../components/viewer/SplashScreen';
import BottomBar from '../components/viewer/BottomBar';
import NavMenu, { NAV_MIN, NAV_MAX, NAV_DEFAULT } from '../components/viewer/NavMenu';
import DragHint from '../components/viewer/DragHint';
import { AnimatePresence } from 'framer-motion';

const MENU_OPEN_KEY = 'orvieto_navmenu_open';
const MENU_WIDTH_KEY = 'orvieto_navmenu_width';
const clampWidth = (w) => Math.max(NAV_MIN, Math.min(NAV_MAX, w));

export default function Viewer() {
  const [currentPanorama, setCurrentPanorama] = useState(null);
  const [arrivalView, setArrivalView] = useState({ yaw: 0, pitch: 0 });
  const [showInfo, setShowInfo] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [gyroEnabled, setGyroEnabled] = useState(false);
  const [compassYaw, setCompassYaw] = useState(0);
  const [infoPopup, setInfoPopup] = useState(null);
  const [splashDone, setSplashDone] = useState(false);
  const [preloadedTextures, setPreloadedTextures] = useState({});
  const [menuOpen, setMenuOpen] = useState(() => localStorage.getItem(MENU_OPEN_KEY) !== 'false');
  const [menuWidth, setMenuWidth] = useState(() => {
    const saved = Number(localStorage.getItem(MENU_WIDTH_KEY));
    return Number.isFinite(saved) && saved > 0 ? clampWidth(saved) : NAV_DEFAULT;
  });
  const containerRef = useRef(null);
  const zoomRef = useRef(null);

  const setMenuOpenPersist = useCallback((v) => {
    setMenuOpen(v);
    try { localStorage.setItem(MENU_OPEN_KEY, String(v)); } catch { /* ignore */ }
  }, []);
  const resizeMenu = useCallback((w) => {
    const clamped = clampWidth(w);
    setMenuWidth(clamped);
    try { localStorage.setItem(MENU_WIDTH_KEY, String(clamped)); } catch { /* ignore */ }
  }, []);

  const { data: rawPanoramas = [], isLoading } = useQuery({
    queryKey: ['panoramas'],
    queryFn: () => Panorama.list('order'),
  });

  // Resolve idb:// media references to usable object URLs before rendering.
  const [panoramas, setPanoramas] = useState([]);
  useEffect(() => {
    let alive = true;
    resolveAllMedia(rawPanoramas).then((res) => { if (alive) setPanoramas(res); });
    return () => { alive = false; };
  }, [rawPanoramas]);

  useEffect(() => {
    if (panoramas.length === 0) return;
    const loader = new THREE.TextureLoader();
    panoramas.forEach((p) => {
      loader.load(p.image_url, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        setPreloadedTextures(prev => ({ ...prev, [p.image_url]: tex }));
      });
    });
  }, [panoramas]);

  useEffect(() => {
    if (panoramas.length > 0 && !currentPanorama) {
      const panoId = new URLSearchParams(window.location.search).get('id');
      setCurrentPanorama((panoId && panoramas.find(p => p.id === panoId)) || panoramas[0]);
    }
  }, [panoramas, currentPanorama]);

  const navigateTo = useCallback((target, arrival = null) => {
    setCurrentPanorama(target);
    setArrivalView(arrival || { yaw: target.initial_yaw || 0, pitch: target.initial_pitch || 0 });
    setInfoPopup(null);
    setShowInfo(false);
    window.history.replaceState(null, '', `?id=${target.id}`);
  }, []);

  const handleHotspotClick = useCallback((hotspot) => {
    const target = panoramas.find(p => p.id === hotspot.target_panorama_id);
    if (!target) return;
    navigateTo(target, { yaw: hotspot.yaw || 0, pitch: hotspot.pitch || 0 });
  }, [panoramas, navigateTo]);

  const handleInfoHotspotClick = useCallback((hotspot, x, y) => {
    setInfoPopup(prev => (prev?.hotspot === hotspot ? null : { hotspot, x, y }));
  }, []);

  const handleViewChange = useCallback((yaw) => setCompassYaw(yaw), []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen();
    } else {
      document.exitFullscreen();
    }
  }, []);

  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  // Global shortcuts: F → fullscreen, Esc → close any open overlay
  useEffect(() => {
    const onKey = (e) => {
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      if (e.key === 'Escape') {
        setInfoPopup(null);
        setShowInfo(false);
      } else if ((e.key === 'f' || e.key === 'F') && !e.metaKey && !e.ctrlKey) {
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleFullscreen]);

  const handleToggleGyro = useCallback(async () => {
    if (gyroEnabled) { setGyroEnabled(false); return; }
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      const perm = await DeviceOrientationEvent.requestPermission();
      if (perm === 'granted') setGyroEnabled(true);
    } else {
      setGyroEnabled(true);
    }
  }, [gyroEnabled]);

  const handleZoomIn = useCallback(() => zoomRef.current?.zoomIn?.(), []);
  const handleZoomOut = useCallback(() => zoomRef.current?.zoomOut?.(), []);

  // Loading while the query runs OR while media refs are still resolving.
  if ((isLoading || rawPanoramas.length !== panoramas.length) && rawPanoramas.length > 0 || (isLoading && rawPanoramas.length === 0)) {
    return (
      <div className="fixed inset-0 bg-[#020617] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!splashDone && panoramas.length > 0) {
    return (
      <AnimatePresence>
        <SplashScreen panoramas={panoramas} onReady={() => setSplashDone(true)} />
      </AnimatePresence>
    );
  }

  if (panoramas.length === 0) {
    return (
      <div className="fixed inset-0 bg-black flex flex-col items-center justify-center text-white">
        <div className="text-center max-w-sm px-6">
          <div className="w-20 h-20 rounded-full bg-white/5 flex items-center justify-center mx-auto mb-6">
            <svg className="w-10 h-10 text-white/30" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <h2 className="text-xl font-semibold mb-3">Nessuna scena</h2>
          <p className="text-white/50 text-sm mb-6">Carica la prima foto 360° dall'area di gestione per avviare il tour.</p>
          <a href="/admin" className="inline-block bg-blue-600 text-white px-6 py-2.5 rounded-full text-sm font-medium hover:bg-blue-500 transition-colors">
            Apri gestione
          </a>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="fixed inset-0 bg-black overflow-hidden flex">
      <div
        className="relative flex-1 h-full overflow-hidden"
        style={{ transition: 'all 0.22s ease' }}
        onClick={() => setInfoPopup(null)}
      >
        {currentPanorama && (
          <PanoramaViewer
            imageUrl={currentPanorama.image_url}
            hotspots={currentPanorama.hotspots || []}
            infoHotspots={currentPanorama.info_hotspots || []}
            onHotspotClick={handleHotspotClick}
            onInfoHotspotClick={handleInfoHotspotClick}
            initialYaw={arrivalView.yaw}
            initialPitch={arrivalView.pitch}
            gyroEnabled={gyroEnabled}
            onViewChange={handleViewChange}
            preloadedTextures={preloadedTextures}
            zoomRef={zoomRef}
          />
        )}

        <TopBar
          currentPanorama={currentPanorama}
          panoramas={panoramas}
          onSelect={navigateTo}
          showInfo={showInfo}
          onToggleInfo={() => setShowInfo(v => !v)}
        />

        <LocationInfo panorama={currentPanorama} visible={showInfo} onClose={() => setShowInfo(false)} />

        {infoPopup && (
          <InfoHotspotPopup
            hotspot={infoPopup.hotspot}
            screenX={infoPopup.x}
            screenY={infoPopup.y}
            onClose={() => setInfoPopup(null)}
          />
        )}

        <Compass yaw={compassYaw - (currentPanorama?.north_offset || 0)} />

        <DragHint />

        <BottomBar
          panoramas={panoramas}
          currentId={currentPanorama?.id}
          onSelect={navigateTo}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          gyroEnabled={gyroEnabled}
          onToggleGyro={handleToggleGyro}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
        />
      </div>

      <div
        className="relative h-full flex-shrink-0 flex"
        style={{ width: menuOpen ? menuWidth : 0 }}
      >
        <NavMenu
          panoramas={panoramas}
          currentPanorama={currentPanorama}
          onNavigate={navigateTo}
          open={menuOpen}
          width={menuWidth}
          onResize={resizeMenu}
          onOpen={() => setMenuOpenPersist(true)}
          onClose={() => setMenuOpenPersist(false)}
        />
      </div>
    </div>
  );
}
