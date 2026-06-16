import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Panorama } from '@/api/panoramaService';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Eye, Map, Download, Upload, Loader2 } from 'lucide-react';
import RouteMapEditor from '../components/admin/RouteMapEditor';
import { exportPackage, importPackage } from '@/lib/dataPackage';

export default function Admin() {
  const [selectedId, setSelectedId] = useState(null);
  const [pkgBusy, setPkgBusy] = useState('');
  const importInputRef = useRef(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const handleExport = async () => {
    setPkgBusy('export');
    try {
      const res = await exportPackage();
      alert(`Pacchetto esportato: ${res.scenes} scene, ${res.files} file.`);
    } catch (e) {
      alert('Esportazione fallita: ' + (e?.message || e));
    } finally { setPkgBusy(''); }
  };

  const handleImport = async (file) => {
    if (!file) return;
    const merge = window.confirm(
      'Importare il pacchetto.\n\nOK = UNISCI alle scene esistenti (aggiorna per id)\nAnnulla = SOSTITUISCI tutte le scene attuali'
    );
    setPkgBusy('import');
    try {
      const res = await importPackage(file, merge ? 'merge' : 'replace');
      await queryClient.invalidateQueries({ queryKey: ['panoramas'] });
      alert(`Pacchetto importato (${res.mode === 'merge' ? 'unione' : 'sostituzione'}): ${res.scenes} scene, ${res.files} file.`);
    } catch (e) {
      alert('Importazione fallita: ' + (e?.message || e));
    } finally {
      setPkgBusy('');
      if (importInputRef.current) importInputRef.current.value = '';
    }
  };

  const { data: panoramas = [] } = useQuery({
    queryKey: ['panoramas'],
    queryFn: () => Panorama.list('order'),
  });

  const byId = Object.fromEntries(panoramas.map(p => [p.id, p]));

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => Panorama.update(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['panoramas'] }),
  });

  const createMutation = useMutation({
    mutationFn: (data) => Panorama.create(data),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['panoramas'] });
      if (created?.id) {
        setSelectedId(created.id);
        navigate(`/admin/scene/${created.id}`);
      }
    },
  });

  const syncHotspots = (scene, connections) => {
    const existing = scene.hotspots || [];
    const kept = existing.filter(h => connections.includes(h.target_panorama_id));
    const presentTargets = new Set(kept.map(h => h.target_panorama_id));
    const added = connections
      .filter(cid => !presentTargets.has(cid))
      .map(cid => ({
        target_panorama_id: cid,
        target_title: byId[cid]?.title || '',
        yaw: 0,
        pitch: 0,
      }));
    return { connections, hotspots: [...kept, ...added] };
  };

  const handleToggleConnection = async (aId, bId) => {
    const a = byId[aId], b = byId[bId];
    if (!a || !b) return;
    const aConn = a.connections || [];
    const connected = aConn.includes(bId);
    const newAConn = connected ? aConn.filter(id => id !== bId) : [...aConn, bId];
    const newBConn = connected
      ? (b.connections || []).filter(id => id !== aId)
      : [...(b.connections || []), aId];
    await Promise.all([
      updateMutation.mutateAsync({ id: aId, data: syncHotspots(a, newAConn) }),
      updateMutation.mutateAsync({ id: bId, data: syncHotspots(b, newBConn) }),
    ]);
  };

  const handleMoveNode = (id, pos) => updateMutation.mutate({ id, data: pos });

  const handleCreateAt = (title, pos) => {
    createMutation.mutate({ title, image_url: '', tunnel_x: pos.x, tunnel_y: pos.y, order: panoramas.length });
  };

  const handleAttachAt = (scene, pos) => {
    updateMutation.mutate({ id: scene.id, data: { tunnel_x: pos.x, tunnel_y: pos.y } });
  };

  return (
    <div className="fixed inset-0 flex flex-col bg-background">
      <div className="flex items-center justify-between px-5 py-3 glass-strong flex-shrink-0" style={{ borderRadius: 0, borderTop: 'none', borderLeft: 'none', borderRight: 'none' }}>
        <div className="flex items-center gap-3">
          <Map className="w-5 h-5 text-primary" />
          <h1 className="text-lg font-bold">Editor Mappa Percorsi</h1>
          <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
            {panoramas.length} scene
          </span>
        </div>
        <div className="flex items-center gap-2">
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => handleImport(e.target.files?.[0])}
          />
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => importInputRef.current?.click()} disabled={!!pkgBusy} title="Importa un pacchetto dati condiviso">
            {pkgBusy === 'import' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            <span className="hidden sm:inline">Importa</span>
          </Button>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={handleExport} disabled={!!pkgBusy} title="Esporta tutte le scene e i file in un pacchetto condivisibile">
            {pkgBusy === 'export' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            <span className="hidden sm:inline">Esporta</span>
          </Button>
          <a href="/">
            <Button variant="outline" size="sm" className="gap-1.5">
              <Eye className="w-4 h-4" /> <span className="hidden sm:inline">Visualizza</span>
            </Button>
          </a>
        </div>
      </div>

      <div className="flex-1 min-h-0">
        <RouteMapEditor
          panoramas={panoramas}
          selectedId={selectedId}
          onSelectScene={setSelectedId}
          onCreateAt={handleCreateAt}
          onAttachAt={handleAttachAt}
          onMoveNode={handleMoveNode}
          onToggleConnection={handleToggleConnection}
          onEditScene={(id) => navigate(`/admin/scene/${id}`)}
        />
      </div>
    </div>
  );
}
