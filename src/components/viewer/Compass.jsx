import React from 'react';

/**
 * Visual compass that rotates based on current yaw (degrees).
 * yaw=0 → looking North, yaw increases clockwise.
 */
export default function Compass({ yaw = 0 }) {
  // The needle points North: rotate opposite to yaw so N always points up relative to world
  const rotation = -yaw;

  return (
    <div className="absolute bottom-20 right-4 z-20 pointer-events-none select-none">
      <div className="relative w-14 h-14 rounded-full flex items-center justify-center glass-pill">
        {/* Rotating dial */}
        <svg
          width="48"
          height="48"
          viewBox="0 0 48 48"
          style={{ transform: `rotate(${rotation}deg)`, transition: 'transform 0.1s linear' }}
        >
          {/* Tick marks */}
          {[0,45,90,135,180,225,270,315].map(a => {
            const rad = (a * Math.PI) / 180;
            const r1 = a % 90 === 0 ? 18 : 20;
            const r2 = 22;
            return (
              <line
                key={a}
                x1={24 + r1 * Math.sin(rad)}
                y1={24 - r1 * Math.cos(rad)}
                x2={24 + r2 * Math.sin(rad)}
                y2={24 - r2 * Math.cos(rad)}
                stroke={a % 90 === 0 ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.3)'}
                strokeWidth={a % 90 === 0 ? 1.5 : 1}
              />
            );
          })}
          {/* North needle — red */}
          <polygon points="24,6 21,24 24,22 27,24" fill="#ef4444" />
          {/* South needle — white */}
          <polygon points="24,42 21,24 24,26 27,24" fill="rgba(255,255,255,0.6)" />
          {/* Center dot */}
          <circle cx="24" cy="24" r="2.5" fill="white" />
        </svg>
        {/* N label — fixed, not rotating */}
        <span
          className="absolute text-[9px] font-bold text-white/80"
          style={{ top: 3, left: '50%', transform: 'translateX(-50%)' }}
        >N</span>
      </div>
    </div>
  );
}