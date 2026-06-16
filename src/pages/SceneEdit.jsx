import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Panorama } from '@/api/panoramaService';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import SceneEditor from '../components/admin/SceneEditor';

export default function SceneEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: panoramas = [], isLoading } = useQuery({
    queryKey: ['panoramas'],
    queryFn: () => Panorama.list('order'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => Panorama.update(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['panoramas'] }),
  });

  const scene = panoramas.find(p => p.id === id) || null;

  const handleSave = async (data) => {
    await updateMutation.mutateAsync({ id, data });
    navigate('/admin');
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="sticky top-0 z-10 flex items-center gap-3 px-5 py-3 glass-strong" style={{ borderRadius: 0, borderTop: 'none', borderLeft: 'none', borderRight: 'none' }}>
        <Button variant="outline" size="sm" className="gap-1.5" onClick={() => navigate('/admin')}>
          <ArrowLeft className="w-4 h-4" /> Torna alla mappa
        </Button>
        <h1 className="text-lg font-bold truncate">
          {scene ? `Modifica — ${scene.title}` : 'Modifica scena'}
        </h1>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-32">
          <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" />
        </div>
      ) : scene ? (
        <div className="max-w-4xl mx-auto">
          <SceneEditor
            key={id}
            panorama={scene}
            allPanoramas={panoramas}
            onSave={handleSave}
            isSaving={updateMutation.isPending}
          />
        </div>
      ) : (
        <div className="text-center py-32 text-muted-foreground">Scena non trovata.</div>
      )}
    </div>
  );
}
