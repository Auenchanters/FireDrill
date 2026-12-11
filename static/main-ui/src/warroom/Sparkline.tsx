/**
 * FD-044: a 46×14 trend line for one metric, drawn only from values the drill actually
 * printed in the clue log. Inherits the log line's colour through `currentColor`.
 */
interface SparklineProps {
  points: number[];
  label: string;
  display: string;
}

const W = 46;
const H = 14;
const PAD = 1.5;

export function Sparkline({ points, label, display }: SparklineProps) {
  if (points.length < 2) return null;

  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const step = (W - PAD * 2) / (points.length - 1);

  const coords = points.map((value, i) => {
    const x = PAD + i * step;
    const y = H - PAD - ((value - min) / span) * (H - PAD * 2);
    return [x, y] as const;
  });

  const path = coords.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const [lastX, lastY] = coords[coords.length - 1];

  return (
    <svg
      className="wr-spark"
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`${label} over this drill: ${points.join(', ')}. Now ${display}.`}
      focusable="false"
    >
      <polyline className="wr-spark-line" points={path} />
      <circle className="wr-spark-dot" cx={lastX} cy={lastY} r={1.9} />
    </svg>
  );
}
