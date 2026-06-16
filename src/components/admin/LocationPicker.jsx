import React, { useState, useRef, useEffect } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { MapPin, Search, X, Locate } from 'lucide-react';

/**
 * Interactive GPS coordinate picker with Leaflet map.
 * Click on the map to place the marker, search for addresses, or type coordinates.
 */
export default function LocationPicker({ lat, lng, onChange }) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [mapLoaded, setMapLoaded] = useState(false);
  const hasCoords = lat != null && lng != null;

  // Editable text mirrors of the coords so manual typing isn't fought by the
  // controlled float value (committed on blur / Enter).
  const [latStr, setLatStr] = useState(lat != null ? String(lat) : '');
  const [lngStr, setLngStr] = useState(lng != null ? String(lng) : '');
  useEffect(() => { setLatStr(lat != null ? String(lat) : ''); }, [lat]);
  useEffect(() => { setLngStr(lng != null ? String(lng) : ''); }, [lng]);

  const commitCoords = (ls, gs) => {
    const la = ls.trim() === '' ? null : parseFloat(ls);
    const lo = gs.trim() === '' ? null : parseFloat(gs);
    onChange({
      lat: Number.isFinite(la) ? la : null,
      lng: Number.isFinite(lo) ? lo : null,
    });
  };

  // Initialize Leaflet map on first render
  useEffect(() => {
    if (mapLoaded || !mapContainerRef.current) return;

    // Dynamically load Leaflet CSS and JS
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.appendChild(link);

    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.onload = () => {
      initMap();
      setMapLoaded(true);
    };
    document.head.appendChild(script);

    return () => {
      // Cleanup
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
  }, []);

  // Update map when coords change
  useEffect(() => {
    if (!mapLoaded || !mapRef.current || !hasCoords) return;
    const L = window.L;
    if (!L) return;

    mapRef.current.setView([lat, lng], 18);
    if (markerRef.current) mapRef.current.removeLayer(markerRef.current);
    markerRef.current = L.marker([lat, lng]).addTo(mapRef.current);
  }, [lat, lng, mapLoaded]);

  const initMap = () => {
    const L = window.L;
    if (!L || !mapContainerRef.current) return;

    const startLat = lat ?? 41.9028;
    const startLng = lng ?? 12.4964;

    const map = L.map(mapContainerRef.current).setView([startLat, startLng], 18);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      attribution: '© Esri World Imagery',
      maxZoom: 19,
    }).addTo(map);

    if (hasCoords) {
      markerRef.current = L.marker([lat, lng]).addTo(map);
    }

    // Click to place marker
    map.on('click', e => {
      onChange({ lat: e.latlng.lat, lng: e.latlng.lng });
      if (markerRef.current) map.removeLayer(markerRef.current);
      markerRef.current = L.marker([e.latlng.lat, e.latlng.lng]).addTo(map);
    });

    mapRef.current = map;
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&limit=1`;
      const res = await fetch(url);
      const data = await res.json();
      if (data.length > 0) {
        const newLat = parseFloat(data[0].lat);
        const newLng = parseFloat(data[0].lon);
        onChange({ lat: newLat, lng: newLng });
        if (mapRef.current) {
          mapRef.current.setView([newLat, newLng], 18);
        }
      } else {
        alert('Indirizzo non trovato. Prova con coordinate manuali.');
      }
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Search + coordinate controls */}
      <div className="space-y-2">
        <div className="flex gap-2">
          <Input
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSearch()}
            placeholder="Cerca indirizzo o luogo..."
            className="flex-1"
          />
          <Button type="button" variant="outline" onClick={handleSearch} disabled={searching} className="gap-1.5 flex-shrink-0">
            <Search className="w-4 h-4" />
          </Button>
        </div>

        {/* Manual coordinate entry — always available */}
        <div className="grid grid-cols-[1fr_1fr_auto] gap-2 items-end">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Latitudine</Label>
            <Input
              type="number"
              step="any"
              value={latStr}
              placeholder="es. 42.7185"
              onChange={e => setLatStr(e.target.value)}
              onBlur={() => commitCoords(latStr, lngStr)}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commitCoords(latStr, lngStr); } }}
              className="text-xs h-8"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Longitudine</Label>
            <Input
              type="number"
              step="any"
              value={lngStr}
              placeholder="es. 12.1107"
              onChange={e => setLngStr(e.target.value)}
              onBlur={() => commitCoords(latStr, lngStr)}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commitCoords(latStr, lngStr); } }}
              className="text-xs h-8"
            />
          </div>
          <Button type="button" variant="outline" onClick={() => commitCoords(latStr, lngStr)} className="h-8 gap-1.5 flex-shrink-0">
            <Locate className="w-3.5 h-3.5" /> Vai
          </Button>
        </div>
      </div>

      {/* Interactive map */}
      <div
        ref={mapContainerRef}
        className="relative rounded-xl overflow-hidden border border-border bg-muted"
        style={{ height: 300 }}
      />

      {/* Help text + actions */}
      <div className="flex items-start justify-between text-xs text-muted-foreground">
        <p>Clicca sulla mappa per posizionare il marker</p>
        {hasCoords && (
          <button
            onClick={() => onChange({ lat: null, lng: null })}
            className="text-destructive hover:text-destructive/80 flex items-center gap-1"
          >
            <X className="w-3 h-3" /> Cancella
          </button>
        )}
      </div>
    </div>
  );
}