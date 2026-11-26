export type GpuSnapshot = {
  name: string;
  driver: string;
  memoryTotalMb: number;
  memoryUsedMb: number;
  temperatureC: number | null;
  utilizationPct: number | null;
  powerW: number | null;
  fanPct: number | null;
  pcieGen: number | null;
  pcieWidth: number | null;
  coreClockMhz: number | null;
  memClockMhz: number | null;
};

export type GpuProcess = {
  pid: string;
  name: string;
  memoryMb: number;
};

export type LiveTelemetry = {
  gpu: GpuSnapshot | null;
  processes: GpuProcess[];
  error: string | null;
  sampledAt: number;
};

export type DriverRelation = 'current' | 'update' | 'newer' | 'unknown';

export type DriverStatus = {
  installed: string;
  latest: string | null;
  archPackage: string | null;
  relation: DriverRelation;
  updateCommand: string;
  downloadUrl: string;
  checkedAt: number;
  error: string | null;
};

export type SystemInfo = {
  os: string;
  kernel: string;
  session: string;
  desktop: string;
  cpu: string;
  ram: string;
  gpuPci: string;
  iommuGroups: number;
  secureBoot: string;
  tpm: string;
  driver: string;
  cuda: string;
  driverPackage: string | null;
  geforceNow: boolean;
  steam: boolean;
};

export type GamingStack = {
  steam: boolean;
  mangohud: boolean;
  gamemode: boolean;
  geforceNow: boolean;
  wine: boolean;
};

export type GamingProfile = {
  overlay: boolean;
  overlayDetail: string;
  fpsLimit: number;
  vsync: boolean;
  gamemode: boolean;
};

export type GamingProfileState = {
  profile: GamingProfile;
  configPath: string;
  launchOptions: string;
  mangohudAvailable: boolean;
  gamemodeAvailable: boolean;
};

export type SteamGame = {
  appid: string;
  name: string;
  installdir: string;
  sizeOnDisk: number | null;
  lastPlayed: number | null;
};

export type GpuControlStatus = {
  name: string;
  powerLimitW: number | null;
  powerDefaultW: number | null;
  powerMinW: number | null;
  powerMaxW: number | null;
  persistenceEnabled: boolean | null;
  fanSpeedPct: number | null;
  fanManual: boolean | null;
  fanTargetPct: number | null;
  coreOffsetMhz: number | null;
  memoryOffsetMhz: number | null;
  coreOffsetMin: number;
  coreOffsetMax: number;
  memoryOffsetMin: number;
  memoryOffsetMax: number;
  clockLockMinMhz: number;
  clockLockMaxMhz: number | null;
  fanMinPct: number;
  fanMaxPct: number;
  settingsAvailable: boolean;
  settingsError: string | null;
  adminAvailable: boolean;
  passwordless: boolean;
  displayAvailable: boolean;
};

export type UpdateStatus = {
  current: string;
  latest: string | null;
  available: boolean;
  notes: string | null;
  url: string;
  checkedAt: number;
  error: string | null;
};

export type Page =
  | 'dashboard'
  | 'control'
  | 'drivers'
  | 'graphics'
  | 'games'
  | 'system'
  | 'settings';
export type ThemeMode = 'light' | 'dark';
