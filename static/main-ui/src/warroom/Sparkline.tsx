/**
 * FD-044: a 48×16 trend line with translucent area fill and pulsing endpoint dot,
 * drawn only from values the drill actually printed in the clue log.
 * Inherits the log line's colour through `currentColor`.
 */
interface SparklineProps {
  points: number[];
  label: string;
  display: string;
}

const W = 48;
const H = 16;
const PAD = 2;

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

  const linePoints = coords.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const [firstX] = coords[0];
  const [lastX, lastY] = coords[coords.length - 1];
  const areaPath = [
    `M${firstX.toFixed(1)},${(H - PAD).toFixed(1)}`,
    ...coords.map(([x, y]) => `L${x.toFixed(1)},${y.toFixed(1)}`),
    `L${lastX.toFixed(1)},${(H - PAD).toFixed(1)}`,
    'Z',
  ].join(' ');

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
      <path className="wr-spark-area" d={areaPath} />
      <polyline className="wr-spark-line" points={linePoints} />
      <circle className="wr-spark-pulse" cx={lastX} cy={lastY} r={2.2} />
      <circle className="wr-spark-dot" cx={lastX} cy={lastY} r={2} />
    </svg>
  );
}
