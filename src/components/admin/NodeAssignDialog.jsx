import React, { useState } from 'react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { PlusCircle, Link2, Image } from 'lucide-react';

/**
 * Dialog shown when the admin places a new node on the tunnel map.
 * Lets them either create a brand-new scene (just a title for now)
 * or attach an existing un-placed scene to that map position.
 */
export default function NodeAssignDialog({ open, onClose, unplacedScenes = [], onCreate, onAttach }) {
  const [mode, setMode] = useState('create');
  const [title, setTitle] = useState('');

  const reset = () => { setMode('create'); setTitle(''); };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { reset(); onClose(); } }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Nuovo punto sulla mappa</DialogTitle>
          <DialogDescription>Crea una nuova scena o collega una scena esistente a questo punto.</DialogDescription>
        </DialogHeader>

        {/* Mode toggle */}
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => setMode('create')}
            className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border text-sm transition-colors ${
              mode === 'create' ? 'border-primary bg-primary/5 text-primary' : 'border-border hover:bg-muted'
            }`}
          >
            <PlusCircle className="w-5 h-5" /> Nuova scena
          </button>
          <button
            onClick={() => setMode('attach')}
            className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border text-sm transition-colors ${
              mode === 'attach' ? 'border-primary bg-primary/5 text-primary' : 'border-border hover:bg-muted'
            }`}
          >
            <Link2 className="w-5 h-5" /> Scena esistente
          </button>
        </div>

        {mode === 'create' ? (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Titolo scena</Label>
              <Input
                autoFocus
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="Es. Cunicolo Nord"
                onKeyDown={e => { if (e.key === 'Enter' && title.trim()) { onCreate(title.trim()); reset(); } }}
              />
            </div>
            <Button
              className="w-full gap-1.5"
              disabled={!title.trim()}
              onClick={() => { onCreate(title.trim()); reset(); }}
            >
              <PlusCircle className="w-4 h-4" /> Crea e posiziona
            </Button>
            <p className="text-xs text-muted-foreground text-center">
              Caricherai la foto 360° dopo, nell'editor della scena.
            </p>
          </div>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {unplacedScenes.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">
                Tutte le scene sono già posizionate sulla mappa.
              </p>
            ) : (
              unplacedScenes.map(s => (
                <button
                  key={s.id}
                  onClick={() => { onAttach(s); reset(); }}
                  className="w-full flex items-center gap-3 p-2 rounded-lg border border-border hover:bg-muted transition-colors text-left"
                >
                  <div className="w-10 h-10 rounded-md overflow-hidden bg-muted flex-shrink-0">
                    {s.image_url ? (
                      <img src={s.thumbnail_url || s.image_url} alt={s.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center"><Image className="w-4 h-4 text-muted-foreground" /></div>
                    )}
                  </div>
                  <span className="text-sm font-medium truncate">{s.title}</span>
                </button>
              ))
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}