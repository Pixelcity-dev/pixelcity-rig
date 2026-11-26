import { useEffect, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { Slider } from '@astryxdesign/core/Slider';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Switch } from '@astryxdesign/core/Switch';
import { Text } from '@astryxdesign/core/Text';
import {
  AdjustmentsHorizontalIcon,
  ClipboardDocumentIcon,
  PlayIcon,
  ShieldExclamationIcon,
} from '@heroicons/react/24/outline';
import { saveGamingProfile } from '../lib/api';
import { CopyButton } from '../components/CopyButton';
import { PageHeading } from '../components/PageHeading';
import type { GamingProfile, GamingProfileState } from '../types';

type GraphicsProps = {
  state: GamingProfileState | null;
  error: string | null;
  loading: boolean;
  onReload: () => Promise<void>;
};

type Feedback = { tone: 'success' | 'error'; message: string } | null;

const detailLabels: Record<string, string> = {
  minimal: 'Minimal',
  standard: 'Standard',
  full: 'Full',
};

function formatFps(value: number): string {
  return value === 0 ? 'Off' : `${Math.round(value)} FPS`;
}

export function Graphics({ state, error, loading, onReload }: GraphicsProps) {
  const [current, setCurrent] = useState<GamingProfileState | null>(state);
  const [overlay, setOverlay] = useState(false);
  const [overlayDetail, setOverlayDetail] = useState('standard');
  const [fpsLimit, setFpsLimit] = useState(0);
  const [vsync, setVsync] = useState(false);
  const [gamemode, setGamemode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  useEffect(() => {
    setCurrent(state);
    if (!state) {
      return;
    }
    setOverlay(state.profile.overlay);
    setOverlayDetail(state.profile.overlayDetail);
    setFpsLimit(state.profile.fpsLimit);
    setVsync(state.profile.vsync);
    setGamemode(state.profile.gamemode);
  }, [state]);

  const mangohudReady = current?.mangohudAvailable ?? false;
  const gamemodeReady = current?.gamemodeAvailable ?? false;
  const profile: GamingProfile = {
    overlay,
    overlayDetail,
    fpsLimit,
    vsync,
    gamemode,
  };

  const save = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const next = await saveGamingProfile(profile);
      setCurrent(next);
      setFeedback({
        tone: 'success',
        message: 'Saved. Copy the launch options below into a game’s Steam properties.',
      });
      await onReload();
    } catch (reason) {
      setFeedback({ tone: 'error', message: String(reason) });
    } finally {
      setSaving(false);
    }
  };

  if (!current) {
    return (
      <VStack gap={4}>
        <PageHeading
          eyebrow="Linux graphics profile"
          title="Graphics"
          description="MangoHud, frame limiting, VSync and GameMode, saved as a launch profile."
        />
        <Card padding={5}>
          <Text type="supporting">
            {error ?? (loading ? 'Reading the graphics profile…' : 'No graphics profile is available.')}
          </Text>
        </Card>
      </VStack>
    );
  }

  return (
    <VStack gap={4}>
      <PageHeading
        eyebrow="Linux graphics profile"
        title="Graphics"
        description="The controls that map cleanly to Linux: MangoHud telemetry, frame limiting, VSync and GameMode. Saved once, then copied into Steam."
        actions={
          <Button
            label="Save profile"
            variant="primary"
            isLoading={saving}
            isDisabled={saving}
            onClick={() => void save()}
          />
        }
      />

      {error ? (
        <Card variant="muted" padding={4}>
          <HStack gap={3} vAlign="start">
            <Badge variant="error" label="Profile" />
            <Text type="supporting">{error}</Text>
          </HStack>
        </Card>
      ) : null}

      {feedback ? (
        <Card variant="muted" padding={3}>
          <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
            <HStack gap={2} vAlign="center">
              <Badge
                variant={feedback.tone === 'success' ? 'success' : 'error'}
                label={feedback.tone === 'success' ? 'Saved' : 'Action failed'}
              />
              <Text type="supporting">{feedback.message}</Text>
            </HStack>
            <Button
              label="Dismiss"
              size="sm"
              variant="ghost"
              onClick={() => setFeedback(null)}
            />
          </HStack>
        </Card>
      ) : null}

      <Grid columns={{ minWidth: 200, max: 4 }} gap={3}>
        <Card padding={4}>
          <VStack gap={1}>
            <Text type="label" color="secondary">
              Overlay
            </Text>
            <Heading level={3}>{overlay ? 'MangoHud on' : 'Off'}</Heading>
            <Text type="supporting">
              {mangohudReady ? 'Installed and ready' : 'MangoHud is not installed'}
            </Text>
          </VStack>
        </Card>
        <Card padding={4}>
          <VStack gap={1}>
            <Text type="label" color="secondary">
              Frame cap
            </Text>
            <Heading level={3}>{formatFps(fpsLimit)}</Heading>
            <Text type="supporting">Applied through MangoHud</Text>
          </VStack>
        </Card>
        <Card padding={4}>
          <VStack gap={1}>
            <Text type="label" color="secondary">
              GameMode
            </Text>
            <Heading level={3}>{gamemode ? 'On' : 'Off'}</Heading>
            <Text type="supporting">
              {gamemodeReady ? 'gamemoderun available' : 'GameMode is not installed'}
            </Text>
          </VStack>
        </Card>
        <Card padding={4}>
          <VStack gap={1}>
            <Text type="label" color="secondary">
              Config
            </Text>
            <Heading level={3}>{detailLabels[overlayDetail] ?? 'Standard'}</Heading>
            <Text type="supporting">Pixelcity Rig MangoHud file</Text>
          </VStack>
        </Card>
      </Grid>

      <Grid columns={{ minWidth: 320, max: 2 }} gap={3}>
        <Card padding={5}>
          <VStack gap={3}>
            <HStack gap={2} vAlign="center">
              <Icon icon={AdjustmentsHorizontalIcon} size="md" color="accent" />
              <Heading level={3}>Overlay and pacing</Heading>
            </HStack>
            <Text type="supporting">
              MangoHud is the Linux equivalent of the NVIDIA overlay. This writes a separate
              config file, so it does not overwrite your personal MangoHud settings.
            </Text>

            <Switch
              label="Enable MangoHud overlay"
              description="Adds the MangoHud wrapper to the generated Steam launch options."
              value={overlay}
              isDisabled={saving || (!mangohudReady && !overlay)}
              disabledMessage="Install mangohud before enabling the overlay."
              onChange={checked => {
                setOverlay(checked);
                if (!checked) {
                  setFpsLimit(0);
                  setVsync(false);
                }
              }}
            />

            <Slider
              label="Frame limit"
              value={fpsLimit}
              min={0}
              max={240}
              step={30}
              valueDisplay="text"
              formatValue={formatFps}
              description="0 leaves the frame rate uncapped. The cap is enforced by MangoHud."
              isDisabled={saving || !overlay}
              disabledMessage="Turn on the MangoHud overlay first."
              onChange={setFpsLimit}
            />

            <Switch
              label="VSync"
              description="Adds MangoHud's vsync option. Actual support depends on the game and Proton."
              value={vsync}
              isDisabled={saving || !overlay}
              disabledMessage="VSync is applied by MangoHud."
              onChange={setVsync}
            />

            <VStack gap={2}>
              <Text type="supporting">Overlay detail</Text>
              <HStack gap={2} wrap="wrap">
                {(['minimal', 'standard', 'full'] as const).map(detail => (
                  <Button
                    key={detail}
                    label={detailLabels[detail]}
                    size="sm"
                    variant={overlayDetail === detail ? 'primary' : 'secondary'}
                    isDisabled={saving || !overlay}
                    onClick={() => setOverlayDetail(detail)}
                  />
                ))}
              </HStack>
              <Text type="supporting">
                Minimal shows FPS, frame time, GPU and CPU. Full adds temperatures, power, RAM, API,
                Wine and architecture.
              </Text>
            </VStack>
          </VStack>
        </Card>

        <Card padding={5}>
          <VStack gap={3}>
            <HStack gap={2} vAlign="center">
              <Icon icon={PlayIcon} size="md" color="accent" />
              <Heading level={3}>Process priority</Heading>
            </HStack>
            <Text type="supporting">
              GameMode asks the system for a temporary performance profile while a game is running.
              Pixelcity Rig only adds the wrapper; it does not change CPU governors or daemons.
            </Text>
            <Switch
              label="Use GameMode"
              description="Adds gamemoderun before %command%."
              value={gamemode}
              isDisabled={saving || (!gamemodeReady && !gamemode)}
              disabledMessage="Install gamemode before enabling it."
              onChange={setGamemode}
            />
            <Card variant="muted" padding={3}>
              <VStack gap={1}>
                <Text weight="semibold">Installed tools</Text>
                <Text type="supporting">
                  MangoHud: {mangohudReady ? 'available' : 'missing'} · GameMode:{' '}
                  {gamemodeReady ? 'available' : 'missing'}
                </Text>
              </VStack>
            </Card>
          </VStack>
        </Card>
      </Grid>

      <Card padding={5}>
        <VStack gap={3}>
          <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
            <HStack gap={2} vAlign="center">
              <Icon icon={ClipboardDocumentIcon} size="md" color="accent" />
              <Heading level={3}>Steam launch options</Heading>
            </HStack>
            <Badge label="Applies to every game" />
          </HStack>
          <Text type="supporting">
            Paste this into a game’s Properties → General → Launch Options. Pixelcity Rig does not
            edit Steam’s files.
          </Text>
          <Card variant="muted" padding={3}>
            <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
              <Text type="code">{current.launchOptions}</Text>
              <CopyButton text={current.launchOptions} label="Copy options" />
            </HStack>
          </Card>
          <VStack gap={1}>
            <Text type="supporting">MangoHud config</Text>
            <Text type="code">{current.configPath}</Text>
          </VStack>
        </VStack>
      </Card>

      <Card variant="muted" padding={4}>
        <VStack gap={2}>
          <HStack gap={2} vAlign="center">
            <Icon icon={ShieldExclamationIcon} size="sm" color="secondary" />
            <Text weight="semibold">What this page does not claim</Text>
          </HStack>
          <Text type="supporting">
            NVIDIA App’s DLSS overrides, driver-level frame generation, RTX HDR, and Broadcast
            effects are not exposed through the public Linux driver. The profile above uses only
            tools that exist on Linux: MangoHud and GameMode.
          </Text>
        </VStack>
      </Card>
    </VStack>
  );
}
