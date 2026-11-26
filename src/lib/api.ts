import { invoke } from '@tauri-apps/api/core';
import type {
  DriverStatus,
  GamingProfile,
  GamingProfileState,
  GamingStack,
  GpuControlStatus,
  GpuProcess,
  GpuSnapshot,
  SteamGame,
  SystemInfo,
  UpdateStatus,
} from '../types';
import { APP_VERSION, DOWNLOAD_URL } from './brand';

export function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export async function call<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  if (isTauri()) {
    return invoke<T>(command, args);
  }
  return (await demo(command)) as T;
}

export async function launchGeforceNow(): Promise<void> {
  if (!isTauri()) {
    throw new Error('Launching GeForce NOW is only available in the desktop app.');
  }
  await invoke('launch_geforce_now');
}

export async function openUrl(url: string): Promise<void> {
  if (!isTauri()) {
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }
  await invoke('open_url', { url });
}

async function action(command: string, args: Record<string, unknown> = {}): Promise<void> {
  if (!isTauri()) {
    throw new Error('GPU control is only available in the desktop app.');
  }
  await invoke(command, args);
}

export async function setPowerLimit(limit: number): Promise<void> {
  await action('set_power_limit', { limit });
}

export async function setPersistence(enabled: boolean): Promise<void> {
  await action('set_persistence', { enabled });
}

export async function setFanControl(enabled: boolean, pct?: number): Promise<void> {
  await action('set_fan_control', { enabled, pct: pct ?? null });
}

export async function setClockOffsets(core: number, memory: number): Promise<void> {
  await action('set_clock_offsets', { core, memory });
}

export async function setClockLock(minMhz: number, maxMhz: number): Promise<void> {
  await action('set_clock_lock', { minMhz, maxMhz });
}

export async function clearClockLock(): Promise<void> {
  await action('clear_clock_lock');
}

export async function resetGpuTuning(): Promise<void> {
  await action('reset_gpu_tuning');
}

export async function setLiveInterval(milliseconds: number): Promise<void> {
  if (!isTauri()) {
    return;
  }
  await invoke('set_live_interval', { milliseconds });
}

export async function setLivePaused(paused: boolean): Promise<void> {
  if (!isTauri()) {
    return;
  }
  await invoke('set_live_paused', { paused });
}

export async function checkUpdate(): Promise<UpdateStatus> {
  if (!isTauri()) {
    return (await demo('check_update')) as UpdateStatus;
  }
  return invoke<UpdateStatus>('check_update');
}

const demoConfigPath = '~/.config/pixelcity-rig/MangoHud.conf';

function demoLaunchOptions(profile: GamingProfile): string {
  const parts: string[] = [];
  if (profile.overlay) {
    parts.push(`env MANGOHUD_CONFIGFILE="${demoConfigPath}" mangohud`);
  }
  if (profile.gamemode) {
    parts.push('gamemoderun');
  }
  parts.push('%command%');
  return parts.join(' ');
}

export async function saveGamingProfile(profile: GamingProfile): Promise<GamingProfileState> {
  if (!isTauri()) {
    return {
      profile,
      configPath: demoConfigPath,
      launchOptions: demoLaunchOptions(profile),
      mangohudAvailable: true,
      gamemodeAvailable: true,
    };
  }
  return invoke<GamingProfileState>('save_gaming_profile', { profile });
}

let demoTick = 0;

async function demo(command: string): Promise<unknown> {
  await new Promise(resolve => setTimeout(resolve, 120));
  demoTick += 1;
  const wave = Math.sin(demoTick / 3);
  const now = Math.floor(Date.now() / 1000);

  switch (command) {
    case 'gpu_snapshot':
      return {
        name: 'NVIDIA GeForce RTX 5070',
        driver: '620.73.04',
        memoryTotalMb: 12227,
        memoryUsedMb: Math.round(1850 + wave * 180),
        temperatureC: 46 + Math.round(wave * 3),
        utilizationPct: Math.max(2, Math.round(9 + wave * 6)),
        powerW: Math.max(20, 54 + Math.round(wave * 8)),
        fanPct: 31,
        pcieGen: 5,
        pcieWidth: 16,
        coreClockMhz: 2580,
        memClockMhz: 10501,
      } satisfies GpuSnapshot;

    case 'gpu_processes':
      return [] satisfies GpuProcess[];

    case 'gpu_control':
      return {
        name: 'NVIDIA GeForce RTX 5070',
        powerLimitW: 263,
        powerDefaultW: 250,
        powerMinW: 175,
        powerMaxW: 263,
        persistenceEnabled: true,
        fanSpeedPct: 0,
        fanManual: false,
        fanTargetPct: 30,
        coreOffsetMhz: 0,
        memoryOffsetMhz: 0,
        coreOffsetMin: -1000,
        coreOffsetMax: 1000,
        memoryOffsetMin: -2000,
        memoryOffsetMax: 6000,
        clockLockMinMhz: 210,
        clockLockMaxMhz: 3105,
        fanMinPct: 30,
        fanMaxPct: 100,
        settingsAvailable: true,
        settingsError: null,
        adminAvailable: true,
        passwordless: true,
        displayAvailable: true,
      } satisfies GpuControlStatus;

    case 'driver_status':
      return {
        installed: '620.73.04',
        latest: '620.73.04',
        archPackage: 'nvidia-utils 620.73.04-1',
        relation: 'current',
        updateCommand: 'sudo pacman -Syu',
        downloadUrl: 'https://www.nvidia.com/en-us/drivers/',
        checkedAt: now,
        error: null,
      } satisfies DriverStatus;

    case 'system_info':
      return {
        os: 'Arch Linux',
        kernel: '7.3.5-arch1-1',
        session: 'wayland',
        desktop: 'KDE',
        cpu: 'AMD Ryzen 7 7800X3D 8-Core Processor',
        ram: '30.0 GB',
        gpuPci: '01:00.0 VGA compatible controller [0300]: NVIDIA Corporation GB205 [GeForce RTX 5070] [10de:2f04] (rev a1)',
        iommuGroups: 34,
        secureBoot: 'Disabled',
        tpm: 'TPM 2.0',
        driver: '620.73.04',
        cuda: '13.0',
        driverPackage: 'nvidia-utils 620.73.04-1',
        geforceNow: true,
        steam: true,
      } satisfies SystemInfo;

    case 'gaming_stack':
      return {
        steam: true,
        mangohud: true,
        gamemode: true,
        geforceNow: true,
        wine: true,
      } satisfies GamingStack;

    case 'update_status':
    case 'check_update':
      return {
        current: APP_VERSION,
        latest: APP_VERSION,
        available: false,
        notes: null,
        url: DOWNLOAD_URL,
        checkedAt: now,
        error: null,
      } satisfies UpdateStatus;

    case 'gaming_profile':
      return {
        profile: {
          overlay: true,
          overlayDetail: 'standard',
          fpsLimit: 144,
          vsync: true,
          gamemode: true,
        },
        configPath: demoConfigPath,
        launchOptions: demoLaunchOptions({
          overlay: true,
          overlayDetail: 'standard',
          fpsLimit: 144,
          vsync: true,
          gamemode: true,
        }),
        mangohudAvailable: true,
        gamemodeAvailable: true,
      } satisfies GamingProfileState;

    case 'steam_games':
      return [
        {
          appid: '730',
          name: 'Counter-Strike 2',
          installdir: 'Counter-Strike Global Offensive',
          sizeOnDisk: 38_000_000_000,
          lastPlayed: now - 86_400,
        },
        {
          appid: '570',
          name: 'Dota 2',
          installdir: 'dota 2 beta',
          sizeOnDisk: 52_000_000_000,
          lastPlayed: now - 259_200,
        },
        {
          appid: '275850',
          name: 'No Man’s Sky',
          installdir: 'NoMansSky',
          sizeOnDisk: 19_000_000_000,
          lastPlayed: now - 1_209_600,
        },
        {
          appid: '1091500',
          name: 'Cyberpunk 2077',
          installdir: 'Cyberpunk 2077',
          sizeOnDisk: 72_000_000_000,
          lastPlayed: now - 2_592_000,
        },
      ] satisfies SteamGame[];

    default:
      throw new Error(`Unknown demo command: ${command}`);
  }
}
