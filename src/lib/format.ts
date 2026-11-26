import type { DriverRelation, GamingStack } from '../types';

export function formatNumber(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—';
  }
  return value.toFixed(digits);
}

export function formatMemory(megabytes: number): string {
  if (!megabytes) {
    return '0 GB';
  }
  return `${(megabytes / 1024).toFixed(1)} GB`;
}

export function formatSize(bytes: number | null | undefined): string {
  if (!bytes) {
    return '—';
  }
  const gigabytes = bytes / 1024 ** 3;
  if (gigabytes >= 1) {
    return `${gigabytes.toFixed(1)} GB`;
  }
  return `${(bytes / 1024 ** 2).toFixed(0)} MB`;
}

export function formatChecked(unixSeconds: number): string {
  if (!unixSeconds) {
    return '—';
  }
  return new Date(unixSeconds * 1000).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatLastPlayed(unixSeconds: number | null | undefined): string {
  if (!unixSeconds) {
    return 'Never';
  }
  return new Date(unixSeconds * 1000).toLocaleDateString();
}

export function launchOptions(stack: GamingStack | null): string {
  const parts: string[] = [];
  if (stack?.mangohud) {
    parts.push('mangohud');
  }
  if (stack?.gamemode) {
    parts.push('gamemoderun');
  }
  parts.push('%command%');
  return parts.join(' ');
}

export function driverBadge(relation: DriverRelation | undefined): {
  label: string;
  variant: 'success' | 'warning' | 'info' | 'neutral';
} {
  switch (relation) {
    case 'current':
      return { label: 'Driver current', variant: 'success' };
    case 'update':
      return { label: 'Update available', variant: 'warning' };
    case 'newer':
      return { label: 'Newer than feed', variant: 'info' };
    default:
      return { label: 'Driver unknown', variant: 'neutral' };
  }
}
