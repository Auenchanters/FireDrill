const paths = {
  warroom: 'M2 12h5l3-8 4 16 3-8h5',
  library: 'M4 4v16M8 4v16M12 6v14M16 4l5 15',
  readiness: 'M4 19v-5m6 5V9m6 10V4m5 16H2',
  settings: 'M3 7h4m5 0h9M3 17h10m5 0h3M7 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0m6 10a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  replay: 'M3 5v6h6M3 11a9 9 0 1 1 2 7',
  file: 'M14 3H5v18h14V8l-5-5v5h5M9 12h6m-6 4h4',
  network: 'M9 3h6v5H9zM3 16h6v5H3zm12 0h6v5h-6zM12 8v4M6 16v-4h12v4',
  check: 'M4 12l5 5L20 6',
  copy: 'M9 9h11v12H9zM5 15H3V3h11v2',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2',
  down: 'M6 9l6 6 6-6',
  warning: 'M12 3 2 20h20L12 3zm0 6v4m0 3v.3',
  play: 'M6 4v16l13-8z',
  refresh: 'M4 11a8 8 0 0 1 14-4l2 3m0-6v6h-6m6 3a8 8 0 0 1-14 4l-2-3m0 6v-6h6',
  shield: 'M12 2 4 5v6c0 5 4 9 8 11 4-2 8-6 8-11V5zM8 12l3 3 5-6',
};

export function Icon({ name, size = 17 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}
