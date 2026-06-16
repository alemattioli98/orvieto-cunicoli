import React from 'react';
import { Compass } from 'lucide-react';
import DestinationPreview from './DestinationPreview';

/**
 * Sets where North is for this 360° scene. The user rotates the view until the
 * real North is centered on the crosshair; that camera yaw is stored as
 * `north_offset` and the tour's compass is zeroed to it.
 */
export default function NorthOrientationEditor({ panorama, form, onChange }) {
  if (!form?.image_url) return null;
  const preview = { image_url: form.image_url, title: form.title || panorama?.title };
  const value = form.north_offset ?? 0;

  return (
    <div className="space-y-2">
      <div className="rounded-2xl overflow-hidden border border-border bg-black" style={{ height: 280 }}>
        <DestinationPreview
          key="north-view"
          panorama={preview}
          targetYaw={value}
          targetPitch={0}
          onChange={({ target_yaw }) => onChange({ north_offset: target_yaw })}
        />
      </div>
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <p className="flex-1">
          Ruota la vista finché il <strong>Nord reale</strong> è al centro del mirino: quel punto diventa il Nord della bussola del tour.
        </p>
        <span className="flex items-center gap-1.5 bg-muted px-2 py-1 rounded-full font-medium text-foreground flex-shrink-0">
          <Compass className="w-3.5 h-3.5 text-primary" />
          Nord a {((value % 360) + 360) % 360}°
        </span>
      </div>
    </div>
  );
}
