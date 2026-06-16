import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Trash2, Image, Link2, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';

export default function SceneList({ panoramas, isLoading, selectedId, onSelect, onNew, onDelete }) {
  const [deletingId, setDeletingId] = useState(null);

  return (
    <div className="w-64 flex-shrink-0 border-r border-border flex flex-col bg-card">
      <div className="p-3 border-b border-border">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Scene</p>
        <Button size="sm" variant="outline" className="w-full gap-1.5 justify-start" onClick={onNew}>
          <Plus className="w-3.5 h-3.5" /> Nuova scena
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {isLoading ? (
          [1,2,3].map(i => <div key={i} className="h-16 rounded-lg bg-muted animate-pulse" />)
        ) : panoramas.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-8">Nessuna scena</p>
        ) : (
          <AnimatePresence>
            {panoramas.map((p, idx) => (
              <motion.div
                key={p.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.03 }}
              >
                <div
                  onClick={() => onSelect(p.id)}
                  className={`group flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-colors relative ${
                    selectedId === p.id
                      ? 'bg-primary/10 border border-primary/30'
                      : 'hover:bg-muted border border-transparent'
                  }`}
                >
                  {/* Thumbnail */}
                  <div className="w-12 h-12 rounded-md overflow-hidden flex-shrink-0 bg-muted">
                    {p.image_url ? (
                      <img src={p.thumbnail_url || p.image_url} alt={p.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Image className="w-4 h-4 text-muted-foreground" />
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{p.title}</p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <Link2 className="w-3 h-3" />
                      {p.hotspots?.length || 0} hotspot
                    </p>
                  </div>

                  {selectedId === p.id && <ChevronRight className="w-4 h-4 text-primary flex-shrink-0" />}

                  {/* Delete */}
                  <button
                    onClick={(e) => { e.stopPropagation(); setDeletingId(p.id); }}
                    className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-destructive/10 text-destructive"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>

      <AlertDialog open={!!deletingId} onOpenChange={() => setDeletingId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare questa scena?</AlertDialogTitle>
            <AlertDialogDescription>Questa azione non può essere annullata.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => { onDelete(deletingId); setDeletingId(null); }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}