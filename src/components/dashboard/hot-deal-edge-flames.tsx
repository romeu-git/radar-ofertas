"use client";

import { useId } from "react";

/**
 * Efeito estilizado e sutil de chamas orgânicas saindo da borda esquerda
 * dos cards em Oferta Quente (respeita prefers-reduced-motion via CSS).
 */
export function HotDealEdgeFlames({ compact = false }: { compact?: boolean }) {
  const uid = useId().replace(/:/g, "");
  const gradOuter = `flame-outer-${uid}`;
  const gradCore = `flame-core-${uid}`;
  const blurFilter = `flame-blur-${uid}`;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute -left-[12px] top-1.5 bottom-1.5 w-[26px] z-20"
    >
      {/* Brilho suave concentrado na borda esquerda */}
      <span className="hot-edge-aura absolute left-[9px] top-2 bottom-2 w-[7px] rounded-full" />

      {/* Línguas de chama estilizadas subindo de forma orgânica pelo canto esquerdo */}
      <svg
        viewBox={compact ? "0 0 36 120" : "0 0 36 220"}
        preserveAspectRatio="none"
        className="h-full w-full overflow-visible"
      >
        <defs>
          <linearGradient id={gradOuter} x1="0" y1="1" x2="0.4" y2="0">
            <stop offset="0%" stopColor="#EA3815" stopOpacity="0.92" />
            <stop offset="45%" stopColor="#F97316" stopOpacity="0.88" />
            <stop offset="82%" stopColor="#FBBF24" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#FEF08A" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={gradCore} x1="0" y1="1" x2="0.2" y2="0">
            <stop offset="0%" stopColor="#F97316" stopOpacity="0.85" />
            <stop offset="55%" stopColor="#FDE047" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#FFFBEB" stopOpacity="0" />
          </linearGradient>
          <filter id={blurFilter} x="-60%" y="-20%" width="220%" height="140%">
            <feGaussianBlur stdDeviation="1.4" />
          </filter>
        </defs>

        {compact ? (
          <g filter={`url(#${blurFilter})`}>
            {/* Chama principal (meio-inferior esquerda) */}
            <path
              d="M17 112 C12 95 7 82 11 66 C13 57 14 48 12 36 C16 44 20 55 19 69 C22 61 24 54 23 44 C26 57 24 80 21 112 Z"
              fill={`url(#${gradOuter})`}
              className="hot-flame-lick-a"
            />
            <path
              d="M17 110 C14 96 12 85 15 72 C17 65 18 58 17 50 C20 60 20 79 19 110 Z"
              fill={`url(#${gradCore})`}
              className="hot-flame-lick-b"
            />
            {/* Labareda superior delicada */}
            <path
              d="M17 58 C12 46 9 35 13 20 C15 13 16 7 15 2 C19 10 21 22 19 36 C21 44 20 52 18 58 Z"
              fill={`url(#${gradOuter})`}
              className="hot-flame-lick-c"
            />
            {/* Fagulha flutuante sutil */}
            <circle
              cx="12"
              cy="18"
              r="1.9"
              fill="#FDE047"
              className="hot-flame-ember"
            />
          </g>
        ) : (
          <g filter={`url(#${blurFilter})`}>
            {/* Base esquerda luminosa + chama inferior subindo */}
            <path
              d="M18 212 C12 190 7 170 11 146 C13 132 14 118 11 102 C16 114 20 130 19 148 C22 138 24 128 22 114 C26 136 24 172 21 212 Z"
              fill={`url(#${gradOuter})`}
              className="hot-flame-lick-a"
            />
            <path
              d="M18 208 C14 190 12 174 15 154 C17 142 18 132 16 120 C20 136 21 168 19 208 Z"
              fill={`url(#${gradCore})`}
              className="hot-flame-lick-b"
            />

            {/* Labareda central lambendo suavemente a borda esquerda */}
            <path
              d="M18 140 C12 122 8 106 12 86 C14 75 15 65 13 52 C18 64 21 78 19 96 C22 88 23 80 22 70 C25 88 23 116 20 140 Z"
              fill={`url(#${gradOuter})`}
              className="hot-flame-lick-b"
            />
            <path
              d="M18 134 C15 118 13 105 16 90 C18 82 18 75 17 67 C20 79 20 105 19 134 Z"
              fill={`url(#${gradCore})`}
              className="hot-flame-lick-c"
            />

            {/* Ponta superior delicada próxima ao canto esquerdo */}
            <path
              d="M18 74 C13 58 10 44 14 26 C16 17 17 10 16 3 C20 12 22 26 20 44 C22 54 21 64 19 74 Z"
              fill={`url(#${gradOuter})`}
              className="hot-flame-lick-c"
            />

            {/* Fagulhas sutis */}
            <circle
              cx="11"
              cy="42"
              r="2"
              fill="#FDE047"
              className="hot-flame-ember"
            />
            <circle
              cx="9"
              cy="118"
              r="1.6"
              fill="#FDBA74"
              className="hot-flame-ember-slow"
            />
          </g>
        )}
      </svg>
    </div>
  );
}
