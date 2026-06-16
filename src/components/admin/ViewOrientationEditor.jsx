import React from 'react';
import { Home } from 'lucide-react';
import DestinationPreview from './DestinationPreview';

/**
 * Simplified: only manages the DEFAULT view of this scene (initial_yaw / initial_pitch).
 * Arrival sequences are now managed per-hotspot inside HotspotEditor → ViewSequenceEditor.
 */
export default function ViewOrientationEditor({ panorama, form, onChange }) {
  if (!form?.image_url) return null;

  const previewPanorama = { image_url: form.image_url, title: form.title || panorama?.title };

  return (
    <div className="space-y-2">
      <div className="rounded-2xl overflow-hidden border border-border bg-black" style={{ height: 280 }}>
        <DestinationPreview
          key="default-view"
          panorama={previewPanorama}
          targetYaw={form.initial_yaw ?? 0}
          targetPitch={form.initial_pitch ?? 0}
          onChange={({ target_yaw, target_pitch }) => onChange({ initial_yaw: target_yaw, initial_pitch: target_pitch })}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Trascina per impostare l'orientamento iniziale quando questa scena viene aperta direttamente.
      </p>
    </div>
  );
}