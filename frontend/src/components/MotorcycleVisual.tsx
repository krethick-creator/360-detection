import React from 'react';
import type { MotorcycleProfile, MotorcycleSilhouetteKey } from '@roadguard/shared';

interface SilhouetteProps {
  silhouetteKey: MotorcycleSilhouetteKey;
  accentHex: string;
  className?: string;
}

export const MotorcycleSilhouetteSvg: React.FC<SilhouetteProps> = ({
  silhouetteKey,
  accentHex,
  className = 'w-full h-full',
}) => {
  const stroke = accentHex || '#06b6d4';

  if (silhouetteKey === 'sport') {
    // Aggressive supersport fairing silhouette (e.g., Yamaha R15 / Panigale / S1000RR)
    return (
      <svg viewBox="0 0 560 280" className={className} fill="none">
        <defs>
          <linearGradient id="sportBody" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={stroke} stopOpacity="0.45" />
            <stop offset="100%" stopColor="#0f172a" stopOpacity="0.9" />
          </linearGradient>
        </defs>
        {/* Wheels */}
        <circle cx="122" cy="204" r="54" stroke="#334155" strokeWidth="14" />
        <circle cx="122" cy="204" r="40" stroke={stroke} strokeWidth="2.5" strokeOpacity="0.7" />
        <circle cx="436" cy="204" r="54" stroke="#334155" strokeWidth="14" />
        <circle cx="436" cy="204" r="40" stroke={stroke} strokeWidth="2.5" strokeOpacity="0.7" />
        {/* Swingarm & Exhaust */}
        <path d="M122 204 L238 182 L276 196 L154 218 Z" fill="#1e293b" stroke="#475569" strokeWidth="2" />
        <path d="M118 188 L220 198 L228 212 L114 202 Z" fill="#0f172a" stroke={stroke} strokeWidth="1.5" strokeOpacity="0.6" />
        {/* Tail & Tank & Full Fairing */}
        <path
          d="M92 104 L182 126 L236 112 L310 92 L396 106 L448 134 L416 172 L322 186 L252 182 L176 138 Z"
          fill="url(#sportBody)"
          stroke={stroke}
          strokeWidth="2.5"
        />
        {/* Windscreen & Clip-ons */}
        <path d="M372 102 L416 74 L438 106 Z" fill={stroke} fillOpacity="0.22" stroke={stroke} strokeWidth="2" />
        {/* Forks */}
        <line x1="390" y1="108" x2="436" y2="204" stroke="#94a3b8" strokeWidth="6" strokeLinecap="round" />
        {/* LED DRL Headlight */}
        <path d="M430 124 L452 132 L434 140 Z" fill={stroke} />
      </svg>
    );
  }

  if (silhouetteKey === 'naked') {
    // Streetfighter silhouette (e.g., KTM 390 Duke / MT-15 / Street Triple)
    return (
      <svg viewBox="0 0 560 280" className={className} fill="none">
        <circle cx="126" cy="204" r="54" stroke="#334155" strokeWidth="14" />
        <circle cx="126" cy="204" r="39" stroke={stroke} strokeWidth="2.5" strokeOpacity="0.75" />
        <circle cx="434" cy="204" r="54" stroke="#334155" strokeWidth="14" />
        <circle cx="434" cy="204" r="39" stroke={stroke} strokeWidth="2.5" strokeOpacity="0.75" />
        {/* Trellis frame */}
        <path d="M180 126 L262 110 L328 112 L348 164 L256 176 Z" stroke={stroke} strokeWidth="3" fill="#0f172a" fillOpacity="0.85" />
        {/* Sharp tank shrouds & short tail */}
        <path
          d="M118 106 L202 128 L266 102 L342 96 L380 128 L342 152 L262 138 L188 134 Z"
          fill={stroke}
          fillOpacity="0.28"
          stroke={stroke}
          strokeWidth="2.5"
        />
        {/* Forks & Streetfighter Headlight */}
        <line x1="376" y1="100" x2="434" y2="204" stroke="#94a3b8" strokeWidth="6" strokeLinecap="round" />
        <path d="M388 106 L414 114 L402 136 L382 128 Z" fill="#1e293b" stroke={stroke} strokeWidth="2" />
        <line x1="362" y1="86" x2="390" y2="86" stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" />
      </svg>
    );
  }

  if (silhouetteKey === 'adventure') {
    // High-stance ADV silhouette (e.g., Himalayan 450 / R1300GS / KTM 390 ADV)
    return (
      <svg viewBox="0 0 560 280" className={className} fill="none">
        <circle cx="122" cy="204" r="52" stroke="#334155" strokeWidth="13" />
        <circle cx="122" cy="204" r="37" stroke={stroke} strokeWidth="2" strokeDasharray="6 4" />
        <circle cx="436" cy="202" r="56" stroke="#334155" strokeWidth="12" />
        <circle cx="436" cy="202" r="41" stroke={stroke} strokeWidth="2" strokeDasharray="6 4" />
        {/* Beak + tall rally screen */}
        <path d="M382 88 L404 54 L414 96 Z" fill={stroke} fillOpacity="0.2" stroke={stroke} strokeWidth="2" />
        <path d="M398 118 L466 130 L418 136 Z" fill={stroke} fillOpacity="0.45" stroke={stroke} strokeWidth="2" />
        {/* Upright tank & luggage rack */}
        <path
          d="M94 118 L194 128 L254 124 L310 92 L386 96 L396 144 L312 178 L232 178 L168 138 Z"
          fill="#0f172a"
          fillOpacity="0.88"
          stroke={stroke}
          strokeWidth="2.5"
        />
        <line x1="382" y1="92" x2="436" y2="202" stroke="#94a3b8" strokeWidth="6" strokeLinecap="round" />
      </svg>
    );
  }

  // Cruiser / Roadster / Generic
  return (
    <svg viewBox="0 0 560 280" className={className} fill="none">
      <circle cx="126" cy="204" r="54" stroke="#334155" strokeWidth="14" />
      <circle cx="126" cy="204" r="39" stroke={stroke} strokeWidth="2.5" strokeOpacity="0.7" />
      <circle cx="434" cy="204" r="54" stroke="#334155" strokeWidth="14" />
      <circle cx="434" cy="204" r="39" stroke={stroke} strokeWidth="2.5" strokeOpacity="0.7" />
      {/* Teardrop tank & flat/retro seat */}
      <path
        d="M120 132 L226 132 C248 104 304 94 348 114 L358 158 L280 182 L192 178 Z"
        fill="#0f172a"
        fillOpacity="0.88"
        stroke={stroke}
        strokeWidth="2.5"
      />
      <path d="M126 204 L216 176 L310 176" stroke="#64748b" strokeWidth="5" strokeLinecap="round" />
      <line x1="364" y1="94" x2="434" y2="204" stroke="#94a3b8" strokeWidth="6" strokeLinecap="round" />
      <circle cx="388" cy="116" r="14" fill="#1e293b" stroke={stroke} strokeWidth="2.5" />
    </svg>
  );
};

export const MotorcycleBackdrop: React.FC<{
  profile: MotorcycleProfile | null;
}> = ({ profile }) => {
  const accent = profile?.accentHex ?? '#06b6d4';

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden select-none flex items-center justify-center"
      aria-hidden="true"
    >
      {/* Subtle radial glow matching motorcycle accent color */}
      <div
        className="absolute inset-0 opacity-25"
        style={{
          background: `radial-gradient(circle at 50% 52%, ${accent}33 0%, transparent 62%)`,
        }}
      />
      {profile?.customPhotoUrl ? (
        <div className="relative w-full h-full flex items-center justify-center">
          <img
            src={profile.customPhotoUrl}
            alt={`${profile.manufacturer} ${profile.model}`}
            data-testid="cockpit-motorcycle-photo"
            className="max-h-[82%] max-w-[82%] object-contain opacity-[0.28] drop-shadow-2xl"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 46% 50%, rgba(5,8,15,0.68) 18%, rgba(5,8,15,0.22) 55%, rgba(5,8,15,0.92) 95%)',
            }}
          />
        </div>
      ) : (
        <div className="w-[min(680px,82vw)] opacity-[0.18]">
          <MotorcycleSilhouetteSvg
            silhouetteKey={profile?.silhouetteKey ?? 'generic'}
            accentHex={accent}
          />
        </div>
      )}
    </div>
  );
};
