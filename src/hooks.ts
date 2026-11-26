import { useCallback, useEffect, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import { call, checkUpdate, isTauri, setLiveInterval, setLivePaused } from './lib/api';
import type { GpuProcess, GpuSnapshot, LiveTelemetry, UpdateStatus } from './types';

export function useGpu(refreshMs: number) {
  const [data, setData] = useState<GpuSnapshot | null>(null);
  const [history, setHistory] = useState<GpuSnapshot[]>([]);
  const [processes, setProcesses] = useState<GpuProcess[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let unlisten: (() => void) | undefined;
    let timer: number | undefined;

    const accept = (gpu: GpuSnapshot, nextProcesses?: GpuProcess[]) => {
      if (cancelled) {
        return;
      }
      setData(gpu);
      setError(null);
      setLive(true);
      setHistory(previous => [...previous.slice(-59), gpu]);
      if (nextProcesses) {
        setProcesses(nextProcesses);
      }
    };

    if (isTauri()) {
      void (async () => {
        try {
          const [initialGpu, initialProcesses] = await Promise.all([
            call<GpuSnapshot>('gpu_snapshot'),
            call<GpuProcess[]>('gpu_processes'),
          ]);
          accept(initialGpu, initialProcesses);
        } catch (reason) {
          if (!cancelled) {
            setError(String(reason));
          }
        }

        try {
          unlisten = await listen<LiveTelemetry>('gpu-live', event => {
            const { gpu, processes: nextProcesses, error: nextError } = event.payload;
            if (gpu) {
              accept(gpu, nextProcesses);
            } else if (nextError) {
              setError(nextError);
              setLive(false);
            }
          });
        } catch (reason) {
          if (!cancelled) {
            setError(String(reason));
          }
        }
      })();
    } else {
      const load = async () => {
        try {
          const [nextGpu, nextProcesses] = await Promise.all([
            call<GpuSnapshot>('gpu_snapshot'),
            call<GpuProcess[]>('gpu_processes'),
          ]);
          accept(nextGpu, nextProcesses);
        } catch (reason) {
          if (!cancelled) {
            setError(String(reason));
          }
        }
      };

      void load();
      timer = window.setInterval(load, refreshMs);
    }

    return () => {
      cancelled = true;
      unlisten?.();
      if (timer !== undefined) {
        window.clearInterval(timer);
      }
    };
  }, [refreshMs]);

  useEffect(() => {
    if (!isTauri()) {
      return;
    }
    void setLiveInterval(refreshMs).catch(() => undefined);
  }, [refreshMs]);

  useEffect(() => {
    if (!isTauri()) {
      return;
    }
    const onVisibility = () => {
      void setLivePaused(document.hidden).catch(() => undefined);
    };
    document.addEventListener('visibilitychange', onVisibility);
    onVisibility();
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  return { data, history, processes, error, live };
}

export function useCommand<T>(command: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const next = await call<T>(command);
      setData(next);
      setError(null);
    } catch (reason) {
      setError(String(reason));
    } finally {
      setLoading(false);
    }
  }, [command]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, error, loading, reload };
}

export function useUpdateFeed() {
  const [data, setData] = useState<UpdateStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const load = useCallback(async (force: boolean) => {
    setChecking(true);
    try {
      const next = force ? await checkUpdate() : await call<UpdateStatus>('update_status');
      setData(next);
      setError(null);
    } catch (reason) {
      setError(String(reason));
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void load(false);
  }, [load]);

  return { data, error, checking, check: () => load(true) };
}
