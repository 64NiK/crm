type Point = { label: string; value: number };

// Server-rendered SVG area chart — no client JS, no chart library.
export default function AreaChart({
  data,
  height = 160,
  color = "#3b82f6",
  id = "area",
}: {
  data: Point[];
  height?: number;
  color?: string;
  id?: string;
}) {
  const width = 720;
  const padX = 8;
  const padTop = 12;
  const padBottom = 24;
  const chartW = width - padX * 2;
  const chartH = height - padTop - padBottom;

  const max = Math.max(...data.map((d) => d.value), 1);
  const stepX = data.length > 1 ? chartW / (data.length - 1) : chartW;

  const points = data.map((d, i) => ({
    x: padX + i * stepX,
    y: padTop + chartH - (d.value / max) * chartH,
  }));

  // Smooth the line with quadratic curves through midpoints
  let path = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const midX = (prev.x + curr.x) / 2;
    path += ` Q ${prev.x} ${prev.y}, ${midX} ${(prev.y + curr.y) / 2}`;
    path += ` T ${curr.x} ${curr.y}`;
  }

  const areaPath = `${path} L ${points[points.length - 1].x} ${padTop + chartH} L ${points[0].x} ${padTop + chartH} Z`;

  // Show ~6 x-axis labels
  const labelEvery = Math.max(1, Math.ceil(data.length / 6));

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label="Area chart">
      <defs>
        <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.25" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {/* horizontal gridlines */}
      {[0.25, 0.5, 0.75].map((f) => (
        <line
          key={f}
          x1={padX}
          x2={width - padX}
          y1={padTop + chartH * f}
          y2={padTop + chartH * f}
          stroke="#f1f5f9"
          strokeWidth="1"
        />
      ))}

      <path d={areaPath} fill={`url(#${id}-fill)`} />
      <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />

      {/* last point marker */}
      <circle cx={points[points.length - 1].x} cy={points[points.length - 1].y} r="3.5" fill={color} />
      <circle cx={points[points.length - 1].x} cy={points[points.length - 1].y} r="7" fill={color} opacity="0.15" />

      {data.map((d, i) =>
        i % labelEvery === 0 ? (
          <text
            key={i}
            x={padX + i * stepX}
            y={height - 6}
            fontSize="10"
            fill="#94a3b8"
            textAnchor={i === 0 ? "start" : i > data.length - labelEvery ? "end" : "middle"}
          >
            {d.label}
          </text>
        ) : null
      )}
    </svg>
  );
}
