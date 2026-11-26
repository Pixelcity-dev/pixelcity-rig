import { useId } from 'react';
import { Text } from '@astryxdesign/core/Text';

type SparklineProps = {
  values: number[];
  maxValue: number;
  label: string;
};

export function Sparkline({ values, maxValue, label }: SparklineProps) {
  const gradientId = useId().replace(/:/g, '');

  if (values.length < 2) {
    return <Text type="supporting">Collecting samples…</Text>;
  }

  const width = 600;
  const height = 140;
  const top = 12;
  const bottom = 128;
  const points = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * width;
      const y = bottom - (Math.min(value, maxValue) / maxValue) * (bottom - top);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const area = `0,${height} ${points} ${width},${height}`;

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      style={{ width: '100%', height: '8rem', display: 'block', color: 'var(--color-accent)' }}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={area} fill={`url(#${gradientId})`} />
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
