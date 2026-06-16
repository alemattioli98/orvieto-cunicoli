import React, { useState, useCallback, useEffect } from 'react';
import { uploadFile } from '@/api/panoramaService';
import { putFile, deleteFile } from '@/lib/fileStore';
import { resolveAsset, isRef } from '@/lib/assets';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Save, Loader2, Upload, ImagePlus, FileImage, FileText, X } from 'lucide-react';
import HotspotEditor from './HotspotEditor';
import LocationPicker from './LocationPicker';
import CadastralPositionPicker from './CadastralPositionPicker';
import InfoHotspotEditor from './InfoHotspotEditor';
import ViewOrientationEditor from './ViewOrientationEditor';
import NorthOrientationEditor from './NorthOrientationEditor';
import TunnelPicker from './TunnelPicker';

export default function SceneEditor({ panorama, allPanoramas, onSave, isSaving, isEmbedded }) {
  const [form, setForm] = useState({
    title: panorama?.title || '',
    description: panorama?.description || '',
    image_url: panorama?.image_url || '',
    thumbnail_url: panorama?.thumbnail_url || '',
    lat: panorama?.lat ?? null,
    lng: panorama?.lng ?? null,
    cadastral_map_url: panorama?.cadastral_map_url || '',
    cadastral_x: panorama?.cadastral_x ?? null,
    cadastral_y: panorama?.cadastral_y ?? null,
    visura_pdf_key: panorama?.visura_pdf_key || '',
    visura_pdf_name: panorama?.visura_pdf_name || '',
    sezione_pdf_key: panorama?.sezione_pdf_key || '',
    sezione_pdf_name: panorama?.sezione_pdf_name || '',
    tunnel_x: panorama?.tunnel_x ?? null,
    tunnel_y: panorama?.tunnel_y ?? null,
    initial_yaw: panorama?.initial_yaw || 0,
    initial_pitch: panorama?.initial_pitch || 0,
    north_offset: panorama?.north_offset || 0,
    order: panorama?.order || 0,
    hotspots: panorama?.hotspots || [],
    info_hotspots: panorama?.info_hotspots || [],
  });
  const [uploading, setUploading] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadingCadastral, setUploadingCadastral] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState('');

  // Resolve idb:// media refs to usable URLs for the previews (the form keeps refs).
  const [resolvedImage, setResolvedImage] = useState('');
  const [resolvedCadastral, setResolvedCadastral] = useState('');
  useEffect(() => { resolveAsset(form.image_url).then(setResolvedImage); }, [form.image_url]);
  useEffect(() => { resolveAsset(form.cadastral_map_url).then(setResolvedCadastral); }, [form.cadastral_map_url]);

  const handleUploadPanorama = useCallback(async (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    setUploading(true);
    const { file_url } = await uploadFile(file);
    setForm(prev => ({ ...prev, image_url: file_url }));
    setUploading(false);
  }, []);

  // Generic per-scene PDF upload (visura / sezione) → IndexedDB, stored by key.
  const uploadScenePdf = useCallback(async (field, file) => {
    if (!file || file.type !== 'application/pdf') return;
    const keyField = `${field}_pdf_key`, nameField = `${field}_pdf_name`;
    setUploadingPdf(field);
    const key = `${field}_${panorama?.id || 'new'}_${Date.now()}`;
    await putFile(key, file);
    setForm(prev => {
      if (prev[keyField]) deleteFile(prev[keyField]);
      return { ...prev, [keyField]: key, [nameField]: file.name };
    });
    setUploadingPdf('');
  }, [panorama?.id]);

  const removeScenePdf = useCallback((field) => {
    const keyField = `${field}_pdf_key`, nameField = `${field}_pdf_name`;
    setForm(prev => {
      if (prev[keyField]) deleteFile(prev[keyField]);
      return { ...prev, [keyField]: '', [nameField]: '' };
    });
  }, []);

  const uploadCadastralFile = useCallback(async (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    setUploadingCadastral(true);
    const { file_url } = await uploadFile(file);
    setForm(prev => ({ ...prev, cadastral_map_url: file_url }));
    setUploadingCadastral(false);
  }, []);

  const handleFileInput = (e) => handleUploadPanorama(e.target.files?.[0]);

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    handleUploadPanorama(e.dataTransfer.files?.[0]);
  };

  const handleDragOver = (e) => { e.preventDefault(); setIsDragOver(true); };
  const handleDragLeave = () => setIsDragOver(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(form);
  };

  return (
    <form onSubmit={handleSubmit} className={`space-y-8 ${isEmbedded ? 'p-4 max-w-full' : 'max-w-3xl mx-auto p-6'}`}>
      {!isEmbedded && (
        <div>
          <h2 className="text-xl font-bold">{panorama ? panorama.title : 'Nuova scena'}</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Carica la foto 360° e posiziona le frecce di navigazione e i pin informativi direttamente nella scena.
          </p>
        </div>
      )}

      {/* Basic info */}
      <div className="grid grid-cols-3 gap-4">
        <div className="col-span-2 space-y-1.5">
          <Label>Titolo *</Label>
          <Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Nome della posizione" required />
        </div>
        <div className="space-y-1.5">
          <Label>Ordine</Label>
          <Input type="number" value={form.order} onChange={e => setForm({ ...form, order: Number(e.target.value) })} />
        </div>
        <div className="col-span-3 space-y-1.5">
          <Label>Descrizione</Label>
          <Textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} rows={2} placeholder="Descrizione opzionale..." />
        </div>
      </div>

      {/* Image upload */}
      <div className="space-y-3">
        <Label className="text-base font-semibold">Immagine 360° equirettangolare</Label>

        {!form.image_url ? (
          // Drop zone
          <label
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            className={`flex flex-col items-center justify-center gap-3 border-2 border-dashed rounded-2xl py-12 cursor-pointer transition-colors ${
              isDragOver ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50 hover:bg-muted/50'
            }`}
          >
            <input type="file" accept="image/*" className="hidden" onChange={handleFileInput} />
            {uploading ? (
              <Loader2 className="w-10 h-10 text-primary animate-spin" />
            ) : (
              <ImagePlus className={`w-10 h-10 ${isDragOver ? 'text-primary' : 'text-muted-foreground'}`} />
            )}
            <div className="text-center">
              <p className="font-medium text-sm">{isDragOver ? 'Rilascia qui' : 'Trascina la foto 360° qui'}</p>
              <p className="text-xs text-muted-foreground mt-1">oppure clicca per sfogliare</p>
            </div>
          </label>
        ) : (
          <div className="space-y-2">
            <div className="relative rounded-xl overflow-hidden border border-border h-32 group">
              <img src={resolvedImage} alt="Anteprima" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                <label className="cursor-pointer">
                  <input type="file" accept="image/*" className="hidden" onChange={handleFileInput} />
                  <div className="bg-white text-black px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 hover:bg-white/90">
                    {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                    Cambia immagine
                  </div>
                </label>
              </div>
            </div>
            {!isRef(form.image_url) && (
              <Input
                value={form.image_url}
                onChange={e => setForm({ ...form, image_url: e.target.value })}
                placeholder="URL immagine (oppure carica un file qui sopra)"
                className="text-xs"
              />
            )}
          </div>
        )}
      </div>

      {/* Visual hotspot editor */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <Label className="text-base font-semibold">Frecce di navigazione</Label>
            <p className="text-xs text-muted-foreground mt-0.5">
              Clicca "Aggiungi freccia", naviga nella scena 360° e tocca il punto in cui vuoi far apparire la freccia.
            </p>
          </div>
          <span className="text-xs bg-primary/10 text-primary px-2 py-1 rounded-full font-medium">
          {form.hotspots.length} {form.hotspots.length === 1 ? 'freccia' : 'frecce'}
          </span>
        </div>

        {resolvedImage ? (
          <HotspotEditor
            imageUrl={resolvedImage}
            hotspots={form.hotspots}
            onChange={hotspots => setForm(f => ({ ...f, hotspots }))}
            allPanoramas={allPanoramas}
            currentPanoramaId={panorama?.id}
          />
        ) : (
          <div className="border-2 border-dashed border-border rounded-xl py-8 text-center text-muted-foreground text-sm">
            Carica prima un'immagine 360° per abilitare l'editor visuale
          </div>
        )}
      </div>

      {/* Info hotspots */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <Label className="text-base font-semibold">Pin informativi</Label>
            <p className="text-xs text-muted-foreground mt-0.5">
              Aggiungi punti di interesse nella scena: cliccali nel tour per leggere descrizione e link.
            </p>
          </div>
          <span className="text-xs bg-amber-500/10 text-amber-600 px-2 py-1 rounded-full font-medium">
            {form.info_hotspots.length} pin
          </span>
        </div>
        {resolvedImage ? (
          <InfoHotspotEditor
            imageUrl={resolvedImage}
            hotspots={form.info_hotspots}
            onChange={info_hotspots => setForm(f => ({ ...f, info_hotspots }))}
          />
        ) : (
          <div className="border-2 border-dashed border-border rounded-xl py-8 text-center text-muted-foreground text-sm">
            Carica prima un'immagine 360° per abilitare l'editor visuale
          </div>
        )}
      </div>

      {/* Visura catastale: locator image + position + the full PDF document */}
      <div className="space-y-3">
        <div>
          <Label className="text-base font-semibold">Visura Catastale</Label>
          <p className="text-xs text-muted-foreground mt-0.5">
            Immagine localizzatrice (con punto posizione) mostrata nel menù mappe, e il PDF completo della visura — apribile, annotabile ed esportabile dal tour.
          </p>
        </div>
        {form.cadastral_map_url ? (
          <div className="space-y-2">
            <div className="relative rounded-xl overflow-hidden border border-border h-28 group">
              <img src={resolvedCadastral} alt="Pianta catastale" className="w-full h-full object-contain bg-white" />
              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                <label className="cursor-pointer">
                  <input type="file" accept="image/*" className="hidden" onChange={e => uploadCadastralFile(e.target.files?.[0])} />
                  <div className="bg-white text-black px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 hover:bg-white/90">
                    {uploadingCadastral ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                    Cambia immagine
                  </div>
                </label>
                <button type="button" onClick={() => setForm(f => ({ ...f, cadastral_map_url: '' }))}
                  className="bg-red-500 text-white px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-red-600">
                  Rimuovi
                </button>
              </div>
            </div>
          </div>
        ) : (
          <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-border rounded-xl py-8 cursor-pointer hover:border-primary/50 hover:bg-muted/50 transition-colors">
            <input type="file" accept="image/*" className="hidden" onChange={e => uploadCadastralFile(e.target.files?.[0])} />
            {uploadingCadastral ? (
              <Loader2 className="w-8 h-8 text-primary animate-spin" />
            ) : (
              <FileImage className="w-8 h-8 text-muted-foreground" />
            )}
            <p className="text-sm font-medium">{uploadingCadastral ? 'Caricamento...' : 'Carica pianta catastale'}</p>
            <p className="text-xs text-muted-foreground">PNG, JPG, PDF rasterizzato</p>
          </label>
        )}

        {/* Position marker on the cadastral plan (shown in the viewer's nav menu) */}
        {form.cadastral_map_url && (
          <div className="space-y-1.5 pt-1">
            <Label className="text-sm font-medium">Posizione sulla pianta</Label>
            <p className="text-xs text-muted-foreground">
              Clicca sulla pianta per indicare dove si trova questa scena — il punto comparirà nel menù mappe del tour.
            </p>
            <CadastralPositionPicker
              imageUrl={resolvedCadastral}
              x={form.cadastral_x}
              y={form.cadastral_y}
              onChange={(updates) => setForm(f => ({ ...f, ...updates }))}
            />
          </div>
        )}

        {/* Visura PDF (stored in IndexedDB; opened in the tour's PDF viewer) */}
        <PdfUploadField
          label="Documento PDF della visura"
          fileKey={form.visura_pdf_key}
          fileName={form.visura_pdf_name}
          busy={uploadingPdf === 'visura'}
          onUpload={(file) => uploadScenePdf('visura', file)}
          onRemove={() => removeScenePdf('visura')}
          uploadLabel="Carica PDF visura"
        />
      </div>

      {/* Sezione dei cunicoli (PDF del disegno/rilievo) */}
      <div className="space-y-3">
        <div>
          <Label className="text-base font-semibold">Sezione dei cunicoli</Label>
          <p className="text-xs text-muted-foreground mt-0.5">
            PDF con il disegno/rilievo della sezione — apribile, annotabile ed esportabile dal tour, come la visura.
          </p>
        </div>
        <PdfUploadField
          label="Documento PDF della sezione"
          fileKey={form.sezione_pdf_key}
          fileName={form.sezione_pdf_name}
          busy={uploadingPdf === 'sezione'}
          onUpload={(file) => uploadScenePdf('sezione', file)}
          onRemove={() => removeScenePdf('sezione')}
          uploadLabel="Carica PDF sezione"
        />
      </div>

      {/* Location on map */}
      <div className="space-y-3">
        <div>
          <Label className="text-base font-semibold">Posizione GPS</Label>
          <p className="text-xs text-muted-foreground mt-0.5">
            Segna il punto esatto sulla mappa — sarà visibile nella mini-mappa del tour.
          </p>
        </div>
        <LocationPicker
          lat={form.lat}
          lng={form.lng}
          onChange={({ lat, lng }) => setForm(f => ({ ...f, lat, lng }))}
        />
      </div>

      {/* Position & connections on tunnel map (reference) */}
      <div className="space-y-3">
        <div>
          <Label className="text-base font-semibold">Mappa Cunicoli</Label>
          <p className="text-xs text-muted-foreground mt-0.5">
            Posizione e collegamenti si gestiscono nell'editor "Mappa Percorsi". Qui vedi lo stato attuale.
          </p>
        </div>
        <TunnelPicker
          x={form.tunnel_x}
          y={form.tunnel_y}
          currentScene={panorama}
          otherScenes={(allPanoramas || []).filter(p => p.id !== panorama?.id)}
          onChange={(updates) => setForm(f => ({ ...f, ...updates }))}
        />
      </div>

      {/* View orientation editor */}
      {form.image_url && (
        <div className="space-y-3">
          <div>
            <Label className="text-base font-semibold">Orientamenti visivi</Label>
            <p className="text-xs text-muted-foreground mt-0.5">
              Imposta come appare questa scena: all'apertura diretta, quando si arriva da un'altra scena, e come la si lascia.
            </p>
          </div>
          <ViewOrientationEditor
            panorama={panorama}
            form={{ ...form, image_url: resolvedImage }}
            onChange={(updates) => setForm(f => ({ ...f, ...updates }))}
          />
        </div>
      )}

      {/* North orientation (compass) */}
      {form.image_url && (
        <div className="space-y-3">
          <div>
            <Label className="text-base font-semibold">Orientamento Nord (bussola)</Label>
            <p className="text-xs text-muted-foreground mt-0.5">
              Allinea la bussola del tour al Nord reale di questa foto 360°.
            </p>
          </div>
          <NorthOrientationEditor
            panorama={panorama}
            form={{ ...form, image_url: resolvedImage }}
            onChange={(updates) => setForm(f => ({ ...f, ...updates }))}
          />
        </div>
      )}

      {/* Save */}
      <div className={`flex justify-end ${isEmbedded ? 'pb-2' : 'pb-6'}`}>
        <Button type="submit" disabled={isSaving || uploading} size={isEmbedded ? 'sm' : 'lg'} className={`gap-2 ${isEmbedded ? '' : 'px-8'}`}>
          {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {panorama ? 'Salva' : 'Crea scena'}
        </Button>
      </div>
    </form>
  );
}

// Reusable per-scene PDF uploader (file picker → IndexedDB).
function PdfUploadField({ label, fileKey, fileName, busy, onUpload, onRemove, uploadLabel }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-sm font-medium">{label}</Label>
      {fileKey ? (
        <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 px-3 py-2.5">
          <FileText className="w-5 h-5 text-primary flex-shrink-0" />
          <span className="text-sm truncate flex-1">{fileName || 'documento.pdf'}</span>
          <label className="cursor-pointer px-2 py-1 -my-1 rounded-md hover:bg-white/10">
            <input type="file" accept="application/pdf" className="hidden" onChange={e => onUpload(e.target.files?.[0])} />
            <span className="text-xs font-medium text-primary flex items-center gap-1">
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              Sostituisci
            </span>
          </label>
          <button type="button" onClick={onRemove} className="p-1.5 -m-1 rounded-md text-muted-foreground hover:text-red-500 hover:bg-white/10 transition-colors" title="Rimuovi PDF">
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-border rounded-xl py-6 cursor-pointer hover:border-primary/50 hover:bg-muted/50 transition-colors">
          <input type="file" accept="application/pdf" className="hidden" onChange={e => onUpload(e.target.files?.[0])} />
          {busy ? <Loader2 className="w-7 h-7 text-primary animate-spin" /> : <FileText className="w-7 h-7 text-muted-foreground" />}
          <p className="text-sm font-medium">{busy ? 'Caricamento...' : uploadLabel}</p>
          <p className="text-xs text-muted-foreground">File PDF — apribile e annotabile nel tour</p>
        </label>
      )}
    </div>
  );
}