interface SparklineProps {
  points: number[];
  isFakePromo?: boolean;
  width?: number;
  height?: number;
}

/**
 * Mini-gráfico SVG inline de alta performance (O(1) sem JS de chart) para exibir tendência de preço em cada card.
 */
export function Sparkline({
  points,
  isFakePromo = false,
  width = 88,
  height = 28,
}: SparklineProps) {
  if (!points || points.length < 2) {
    return (
      <div
        className="flex items-center justify-center text-[10px] text-[#9CA3AF]"
        style={{ width, height }}
      >
        —
      </div>
    );
  }

  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = Math.max(1, max - min);
  const pad = 3;

  const coords = points.map((p, idx) => {
    const x = pad + (idx / (points.length - 1)) * (width - pad * 2);
    const y = pad + (1 - (p - min) / span) * (height - pad * 2);
    return { x, y };
  });

  const polylinePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const last = coords[coords.length - 1];
  const firstVal = points[0];
  const lastVal = points[points.length - 1];

  const strokeColor = isFakePromo
    ? "#B91C1C"
    : lastVal < firstVal
      ? "#047857"
      : lastVal > firstVal
        ? "#D9381E"
        : "#1D4ED8";

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="overflow-visible shrink-0"
      aria-label="Tendência recente de preço"
    >
      <polyline
        fill="none"
        stroke={strokeColor}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={polylinePoints}
      />
      <circle cx={last.x} cy={last.y} r="2.75" fill={strokeColor} />
    </svg>
  );
}
