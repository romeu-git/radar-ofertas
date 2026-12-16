"use client";

import { useEffect, useRef, useState, useCallback } from "react";

interface InlineColorWheelProps {
  label: string;
  value: string;
  onChange: (hex: string) => void;
  wheelSize?: number;
}

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  if (!/^[0-9A-Fa-f]{6}$/.test(clean)) return [91, 95, 199];
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  const v = max;
  return [h, s, v];
}

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;

  let rn = 0;
  let gn = 0;
  let bn = 0;
  if (h < 60) {
    rn = c;
    gn = x;
  } else if (h < 120) {
    rn = x;
    gn = c;
  } else if (h < 180) {
    gn = c;
    bn = x;
  } else if (h < 240) {
    gn = x;
    bn = c;
  } else if (h < 300) {
    rn = x;
    bn = c;
  } else {
    rn = c;
    bn = x;
  }

  return [
    Math.round((rn + m) * 255),
    Math.round((gn + m) * 255),
    Math.round((bn + m) * 255),
  ];
}

/**
 * Seletor de cor inline sem pop-ups: campo HEX editável + roda de cores HSV interativa
 * (arraste direto com o mouse/toque) + controle de luminosidade em tempo real.
 */
export function InlineColorWheel({
  label,
  value,
  onChange,
  wheelSize = 76,
}: InlineColorWheelProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);
  const [hexInput, setHexInput] = useState(value.toUpperCase());

  const [r, g, b] = hexToRgb(value);
  const [hue, sat, val] = rgbToHsv(r, g, b);

  // Sincroniza campo HEX quando um preset altera o valor externamente
  useEffect(() => {
    setHexInput(value.toUpperCase());
  }, [value]);

  // Desenha a roda de cores HSV no canvas ajustada pelo brilho (val) atual
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = wheelSize;
    const radius = size / 2;
    const image = ctx.createImageData(size, size);
    const data = image.data;
    const displayVal = Math.max(0.22, val);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = x - radius;
        const dy = y - radius;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const idx = (y * size + x) * 4;

        if (dist <= radius) {
          let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
          if (angle < 0) angle += 360;
          const s = clamp(dist / radius, 0, 1);
          const [pr, pg, pb] = hsvToRgb(angle, s, displayVal);
          const edgeAlpha = dist > radius - 1.2 ? clamp((radius - dist) / 1.2, 0, 1) : 1;
          data[idx] = pr;
          data[idx + 1] = pg;
          data[idx + 2] = pb;
          data[idx + 3] = Math.round(edgeAlpha * 255);
        } else {
          data[idx + 3] = 0;
        }
      }
    }

    ctx.putImageData(image, 0, 0);
  }, [wheelSize, val]);

  const pickColorFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const radius = rect.width / 2;
      const dx = clientX - (rect.left + radius);
      const dy = clientY - (rect.top + radius);
      const dist = Math.min(Math.sqrt(dx * dx + dy * dy), radius);
      let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (angle < 0) angle += 360;
      const nextSat = clamp(dist / radius, 0, 1);
      const nextVal = val < 0.08 ? 0.85 : val;
      const [nr, ng, nb] = hsvToRgb(angle, nextSat, nextVal);
      const nextHex = rgbToHex(nr, ng, nb);
      setHexInput(nextHex);
      onChange(nextHex);
    },
    [onChange, val]
  );

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.preventDefault();
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    pickColorFromPointer(e.clientX, e.clientY);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!draggingRef.current) return;
    pickColorFromPointer(e.clientX, e.clientY);
  }

  function handlePointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  }

  function handleHexInputChange(raw: string) {
    let cleaned = raw.trim().toUpperCase();
    if (cleaned && !cleaned.startsWith("#")) {
      cleaned = `#${cleaned}`;
    }
    cleaned = cleaned.slice(0, 7);
    setHexInput(cleaned);
    if (/^#[0-9A-F]{6}$/.test(cleaned)) {
      onChange(cleaned);
    }
  }

  function handleBrightnessChange(nextValPercent: number) {
    const nextV = clamp(nextValPercent / 100, 0, 1);
    const [nr, ng, nb] = hsvToRgb(hue, sat, nextV);
    const nextHex = rgbToHex(nr, ng, nb);
    setHexInput(nextHex);
    onChange(nextHex);
  }

  // Posição do marcador sobre a roda
  const markerRadius = (wheelSize / 2) * sat;
  const rad = (hue * Math.PI) / 180;
  const markerX = wheelSize / 2 + Math.cos(rad) * markerRadius;
  const markerY = wheelSize / 2 + Math.sin(rad) * markerRadius;

  return (
    <div className="rounded-xl border border-[#E2E8F0] dark:border-white/10 bg-white/85 dark:bg-[#0B0F19]/80 backdrop-blur-sm p-3 flex items-center justify-between gap-3">
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex items-center gap-2">
          <span
            className="h-4 w-4 rounded-full border border-black/15 dark:border-white/20 shadow-inner shrink-0"
            style={{ backgroundColor: value }}
            aria-hidden="true"
          />
          <span className="text-xs font-bold text-[#111827] dark:text-[#F8FAFC] truncate">
            {label}
          </span>
        </div>

        <input
          type="text"
          value={hexInput}
          onChange={(e) => handleHexInputChange(e.target.value)}
          placeholder="#EA3815"
          maxLength={7}
          aria-label={`Código hexadecimal de ${label}`}
          className="w-full rounded-lg border border-[#CBD5E1] dark:border-white/15 bg-white dark:bg-[#161C2C] px-2.5 py-1.5 font-mono text-xs font-semibold text-[#111827] dark:text-[#F8FAFC] uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-[#EA3815]/30"
        />

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] text-[#475569] dark:text-[#94A3B8]">
            <span>Brilho</span>
            <span className="font-mono">{Math.round(val * 100)}%</span>
          </div>
          <input
            type="range"
            min={5}
            max={100}
            value={Math.round(val * 100)}
            onChange={(e) => handleBrightnessChange(Number(e.target.value))}
            aria-label={`Brilho de ${label}`}
            className="w-full h-1.5 rounded-full accent-[#EA3815] cursor-pointer"
          />
        </div>
      </div>

      {/* Roda de cores inline arrastável (sem pop-up) */}
      <div
        className="relative shrink-0 select-none touch-none rounded-full shadow-inner ring-1 ring-black/10"
        style={{ width: wheelSize, height: wheelSize }}
        title="Clique ou arraste na roda para escolher a cor exata"
      >
        <canvas
          ref={canvasRef}
          width={wheelSize}
          height={wheelSize}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="block rounded-full cursor-crosshair"
        />
        <span
          className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.45)]"
          style={{
            left: `${markerX}px`,
            top: `${markerY}px`,
            backgroundColor: value,
          }}
        />
      </div>
    </div>
  );
}
