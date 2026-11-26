import { useEffect, useState } from 'react';
import { Theme } from '@astryxdesign/core/theme';
import { AppShell } from '@astryxdesign/core/AppShell';
import { Card } from '@astryxdesign/core/Card';
import { SideNav, SideNavHeading, SideNavItem, SideNavSection } from '@astryxdesign/core/SideNav';
import { Layout, LayoutContent, LayoutHeader } from '@astryxdesign/core/Layout';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import {
  AdjustmentsHorizontalIcon,
  ArrowPathIcon,
  BoltIcon,
  Cog6ToothIcon,
  ComputerDesktopIcon,
  CpuChipIcon,
  HomeIcon,
  PuzzlePieceIcon,
  RocketLaunchIcon,
} from '@heroicons/react/24/outline';
import { themes, defaultThemeSlug } from './astryx-themes';
import { isTauri, launchGeforceNow, openUrl } from './lib/api';
import { APP_NAME, APP_VERSION, PIXELCITY_URL } from './lib/brand';
import { driverBadge } from './lib/format';
import { useCommand, useGpu, useUpdateFeed } from './hooks';
import { Control } from './pages/Control';
import { Dashboard } from './pages/Dashboard';
import { Drivers } from './pages/Drivers';
import { Games } from './pages/Games';
import { Graphics } from './pages/Graphics';
import { Settings } from './pages/Settings';
import { System } from './pages/System';
import type {
  DriverStatus,
  GamingProfileState,
  GamingStack,
  GpuControlStatus,
  Page,
  SteamGame,
  SystemInfo,
  ThemeMode,
} from './types';

const pageTitles: Record<Page, string> = {
  dashboard: 'Dashboard',
  control: 'GPU Control',
  drivers: 'Drivers',
  graphics: 'Graphics',
  games: 'Games',
  system: 'System',
  settings: 'Settings',
};

const pages = Object.keys(pageTitles) as Page[];

function initialPage(): Page {
  const hash = window.location.hash.replace('#', '');
  return pages.includes(hash as Page) ? (hash as Page) : 'dashboard';
}

function initialMode(): ThemeMode {
  const stored =
    localStorage.getItem('pixelcity-rig.mode') ?? localStorage.getItem('nova.mode');
  return stored === 'light' ? 'light' : 'dark';
}

function initialRefresh(): number {
  const stored = Number(
    localStorage.getItem('pixelcity-rig.refreshMs') ?? localStorage.getItem('nova.refreshMs'),
  );
  return [1000, 2000, 5000].includes(stored) ? stored : 1000;
}

function App() {
  const [page, setPage] = useState<Page>(initialPage);
  const [mode, setMode] = useState<ThemeMode>(initialMode);
  const [refreshMs, setRefreshMs] = useState(initialRefresh);
  const [actionError, setActionError] = useState<string | null>(null);
  const [dismissedUpdate, setDismissedUpdate] = useState(() =>
    localStorage.getItem('pixelcity-rig.dismissedUpdate'),
  );

  const desktop = isTauri();
  const gpu = useGpu(refreshMs);
  const update = useUpdateFeed();
  const driver = useCommand<DriverStatus>('driver_status');
  const control = useCommand<GpuControlStatus>('gpu_control');
  const system = useCommand<SystemInfo>('system_info');
  const stack = useCommand<GamingStack>('gaming_stack');
  const steam = useCommand<SteamGame[]>('steam_games');
  const gaming = useCommand<GamingProfileState>('gaming_profile');

  useEffect(() => {
    localStorage.setItem('pixelcity-rig.mode', mode);
  }, [mode]);

  useEffect(() => {
    localStorage.setItem('pixelcity-rig.refreshMs', String(refreshMs));
  }, [refreshMs]);

  useEffect(() => {
    window.history.replaceState(null, '', `#${page}`);
  }, [page]);

  const badge = driverBadge(driver.data?.relation);
  const updateNotice =
    update.data?.available && update.data.latest && update.data.latest !== dismissedUpdate
      ? update.data
      : null;

  const handleGfn = () => {
    setActionError(null);
    void launchGeforceNow().catch(reason => setActionError(String(reason)));
  };

  const handleOpenUrl = (url: string) => {
    setActionError(null);
    void openUrl(url).catch(reason => setActionError(String(reason)));
  };

  const dismissUpdate = () => {
    if (!update.data?.latest) {
      return;
    }
    localStorage.setItem('pixelcity-rig.dismissedUpdate', update.data.latest);
    setDismissedUpdate(update.data.latest);
  };

  const handleRefresh = () => {
    void driver.reload();
    void control.reload();
    void system.reload();
    void stack.reload();
    void steam.reload();
    void gaming.reload();
  };

  return (
    <Theme theme={themes[defaultThemeSlug]} mode={mode}>
      <AppShell
        variant="surface"
        contentPadding={0}
        sideNav={
          <SideNav
            header={
              <SideNavHeading
                heading={APP_NAME}
                subheading="GPU control for Linux"
                icon={<Icon icon={CpuChipIcon} size="sm" />}
              />
            }
            footer={
              <VStack gap={1}>
                <HStack gap={1} vAlign="center" wrap="wrap">
                  <Badge variant={badge.variant} label={badge.label} />
                  <Text type="supporting">{driver.data?.installed ?? '—'}</Text>
                </HStack>
                <Text type="supporting">{APP_VERSION} · by Pixelcity</Text>
                <Button
                  label="pixelcity.dev"
                  size="sm"
                  variant="ghost"
                  onClick={() => handleOpenUrl(PIXELCITY_URL)}
                />
              </VStack>
            }
          >
            <SideNavSection title="Control">
              <SideNavItem
                label="Dashboard"
                icon={HomeIcon}
                isSelected={page === 'dashboard'}
                onClick={() => setPage('dashboard')}
              />
              <SideNavItem
                label="GPU Control"
                icon={BoltIcon}
                isSelected={page === 'control'}
                onClick={() => setPage('control')}
              />
              <SideNavItem
                label="Drivers"
                icon={CpuChipIcon}
                isSelected={page === 'drivers'}
                onClick={() => setPage('drivers')}
              />
              <SideNavItem
                label="Graphics"
                icon={AdjustmentsHorizontalIcon}
                isSelected={page === 'graphics'}
                onClick={() => setPage('graphics')}
              />
              <SideNavItem
                label="Games"
                icon={PuzzlePieceIcon}
                isSelected={page === 'games'}
                onClick={() => setPage('games')}
              />
              <SideNavItem
                label="System"
                icon={ComputerDesktopIcon}
                isSelected={page === 'system'}
                onClick={() => setPage('system')}
              />
              <SideNavItem
                label="Settings"
                icon={Cog6ToothIcon}
                isSelected={page === 'settings'}
                onClick={() => setPage('settings')}
              />
            </SideNavSection>
          </SideNav>
        }
      >
        <Layout
          height="fill"
          header={
            <LayoutHeader padding={4} hasDivider>
              <HStack hAlign="between" vAlign="center" gap={4} wrap="wrap">
                <HStack gap={2} vAlign="center">
                  <Text type="label" color="secondary">
                    {pageTitles[page]}
                  </Text>
                  <Badge
                    variant={!desktop ? 'warning' : gpu.live ? 'success' : 'neutral'}
                    label={
                      !desktop
                        ? 'Demo mode'
                        : gpu.live
                          ? `Live · ${refreshMs / 1000}s`
                          : 'Connecting'
                    }
                  />
                </HStack>
                <HStack gap={2}>
                  <Button
                    label="Refresh"
                    size="sm"
                    variant="ghost"
                    icon={<Icon icon={ArrowPathIcon} size="sm" />}
                    onClick={handleRefresh}
                  />
                  <Button
                    label="Open GeForce NOW"
                    size="sm"
                    variant="primary"
                    icon={<Icon icon={RocketLaunchIcon} size="sm" />}
                    onClick={handleGfn}
                  />
                </HStack>
              </HStack>
            </LayoutHeader>
          }
          content={
            <LayoutContent padding={6}>
              <VStack gap={4}>
                {actionError ? (
                  <Card variant="muted" padding={3}>
                    <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
                      <HStack gap={2} vAlign="center">
                        <Badge variant="error" label="Action failed" />
                        <Text type="supporting">{actionError}</Text>
                      </HStack>
                      <Button
                        label="Dismiss"
                        size="sm"
                        variant="ghost"
                        onClick={() => setActionError(null)}
                      />
                    </HStack>
                  </Card>
                ) : null}

                {updateNotice ? (
                  <Card variant="muted" padding={3}>
                    <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
                      <HStack gap={2} vAlign="center" wrap="wrap">
                        <Badge variant="info" label={`Update ${updateNotice.latest}`} />
                        <Text type="supporting">
                          {updateNotice.notes ?? 'A newer Pixelcity Rig build is available.'}
                        </Text>
                      </HStack>
                      <HStack gap={2}>
                        <Button
                          label="Download"
                          size="sm"
                          variant="primary"
                          onClick={() => handleOpenUrl(updateNotice.url)}
                        />
                        <Button
                          label="Later"
                          size="sm"
                          variant="ghost"
                          onClick={dismissUpdate}
                        />
                      </HStack>
                    </HStack>
                  </Card>
                ) : null}

                {page === 'dashboard' ? (
                  <Dashboard
                    gpu={gpu.data}
                    history={gpu.history}
                    gpuError={gpu.error}
                    processes={gpu.processes}
                    processesError={gpu.processes === null ? gpu.error : null}
                    driver={driver.data}
                    isDesktop={desktop}
                    onOpenDrivers={() => setPage('drivers')}
                    onOpenGfn={handleGfn}
                    onRefresh={handleRefresh}
                  />
                ) : null}

                {page === 'control' ? (
                  <Control
                    control={control.data}
                    error={control.error}
                    loading={control.loading}
                    onReload={control.reload}
                  />
                ) : null}

                {page === 'drivers' ? (
                  <Drivers
                    driver={driver.data}
                    loading={driver.loading}
                    onReload={driver.reload}
                    onOpenUrl={handleOpenUrl}
                  />
                ) : null}

                {page === 'graphics' ? (
                  <Graphics
                    state={gaming.data}
                    error={gaming.error}
                    loading={gaming.loading}
                    onReload={gaming.reload}
                  />
                ) : null}

                {page === 'games' ? (
                  <Games
                    games={steam.data}
                    error={steam.error}
                    stack={stack.data}
                    gaming={gaming.data}
                    loading={steam.loading}
                    isDesktop={desktop}
                    onRefresh={steam.reload}
                    onLaunchGfn={handleGfn}
                  />
                ) : null}

                {page === 'system' ? (
                  <System
                    info={system.data}
                    error={system.error}
                    loading={system.loading}
                    onRefresh={system.reload}
                  />
                ) : null}

                {page === 'settings' ? (
                  <Settings
                    mode={mode}
                    refreshMs={refreshMs}
                    update={update.data}
                    updateError={update.error}
                    updateChecking={update.checking}
                    onModeChange={setMode}
                    onRefreshChange={setRefreshMs}
                    onCheckUpdates={() => void update.check()}
                    onOpenUrl={handleOpenUrl}
                  />
                ) : null}
              </VStack>
            </LayoutContent>
          }
        />
      </AppShell>
    </Theme>
  );
}

export default App;
