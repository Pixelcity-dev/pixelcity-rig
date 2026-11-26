import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { APP_VERSION, DOWNLOAD_URL, PIXELCITY_URL, SOURCE_URL } from '../lib/brand';
import type { ThemeMode, UpdateStatus } from '../types';
import { PageHeading } from '../components/PageHeading';

type SettingsProps = {
  mode: ThemeMode;
  refreshMs: number;
  update: UpdateStatus | null;
  updateError: string | null;
  updateChecking: boolean;
  onModeChange: (mode: ThemeMode) => void;
  onRefreshChange: (milliseconds: number) => void;
  onCheckUpdates: () => void;
  onOpenUrl: (url: string) => void;
};

export function Settings({
  mode,
  refreshMs,
  update,
  updateError,
  updateChecking,
  onModeChange,
  onRefreshChange,
  onCheckUpdates,
  onOpenUrl,
}: SettingsProps) {
  const updateFailed = Boolean(updateError ?? update?.error);
  const updateLabel = update?.available
    ? `Update ${update.latest}`
    : updateFailed
      ? 'Check failed'
      : 'Up to date';
  const updateVariant = update?.available ? 'info' : updateFailed ? 'warning' : 'success';

  return (
    <VStack gap={4}>
      <PageHeading
        eyebrow="Preferences"
        title="Settings"
        description="Keep the dashboard predictable. Everything stays local."
        actions={<Badge variant="success" label="No telemetry" />}
      />

      <Grid columns={{ minWidth: 300, max: 2 }} gap={3}>
        <Card padding={5}>
          <VStack gap={3}>
            <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
              <Heading level={3}>Updates</Heading>
              <Badge variant={updateVariant} label={updateLabel} />
            </HStack>
            <Text type="supporting">
              Pixelcity Rig checks lab.pixelcity.dev at launch, then at most every six hours. The
              request carries no account, identifier, or machine data.
            </Text>
            <VStack gap={1}>
              <HStack hAlign="between" gap={2}>
                <Text type="supporting">Installed</Text>
                <Text type="code">{APP_VERSION}</Text>
              </HStack>
              <HStack hAlign="between" gap={2}>
                <Text type="supporting">Latest</Text>
                <Text type="code">{update?.latest ?? '—'}</Text>
              </HStack>
            </VStack>
            {update?.available && update.notes ? (
              <Text type="supporting">{update.notes}</Text>
            ) : null}
            {updateFailed ? (
              <Text type="supporting">
                {updateError ?? update?.error}. Downloads stay available at {DOWNLOAD_URL}.
              </Text>
            ) : null}
            <HStack gap={2} wrap="wrap">
              <Button
                label="Check now"
                variant="primary"
                size="sm"
                isLoading={updateChecking}
                isDisabled={updateChecking}
                onClick={onCheckUpdates}
              />
              <Button
                label="Downloads"
                variant="secondary"
                size="sm"
                onClick={() => onOpenUrl(update?.url ?? DOWNLOAD_URL)}
              />
            </HStack>
          </VStack>
        </Card>

        <Card padding={5}>
          <VStack gap={3}>
            <Heading level={3}>Appearance</Heading>
            <Text type="supporting">
              Pixelcity Rig defaults to dark because it is usually open beside a game. Light mode
              is here for daytime desk work.
            </Text>
            <HStack gap={2} wrap="wrap">
              <Button
                label="Dark"
                variant={mode === 'dark' ? 'primary' : 'secondary'}
                onClick={() => onModeChange('dark')}
              />
              <Button
                label="Light"
                variant={mode === 'light' ? 'primary' : 'secondary'}
                onClick={() => onModeChange('light')}
              />
            </HStack>
          </VStack>
        </Card>

        <Card padding={5}>
          <VStack gap={3}>
            <Heading level={3}>Live telemetry</Heading>
            <Text type="supporting">
              The backend samples nvidia-smi and pushes each reading to the UI. A hidden window
              pauses the stream, and history is capped at 60 samples so memory stays bounded.
            </Text>
            <HStack gap={2} wrap="wrap">
              {[1000, 2000, 5000].map(interval => (
                <Button
                  key={interval}
                  label={`${interval / 1000}s`}
                  variant={refreshMs === interval ? 'primary' : 'secondary'}
                  onClick={() => onRefreshChange(interval)}
                />
              ))}
            </HStack>
          </VStack>
        </Card>

        <Card padding={5}>
          <VStack gap={3}>
            <Heading level={3}>Data sources</Heading>
            <VStack gap={2}>
              <HStack hAlign="between" gap={2}>
                <Text type="supporting">GPU telemetry</Text>
                <Text type="code">nvidia-smi</Text>
              </HStack>
              <HStack hAlign="between" gap={2}>
                <Text type="supporting">Driver release check</Text>
                <Text type="code">download.nvidia.com</Text>
              </HStack>
              <HStack hAlign="between" gap={2}>
                <Text type="supporting">Steam library</Text>
                <Text type="code">appmanifest_*.acf</Text>
              </HStack>
              <HStack hAlign="between" gap={2}>
                <Text type="supporting">GPU controls</Text>
                <Text type="code">nvidia-smi · nvidia-settings</Text>
              </HStack>
              <HStack hAlign="between" gap={2}>
                <Text type="supporting">Update check</Text>
                <Text type="code">lab.pixelcity.dev</Text>
              </HStack>
              <HStack hAlign="between" gap={2}>
                <Text type="supporting">System facts</Text>
                <Text type="code">/proc · /sys · lspci</Text>
              </HStack>
            </VStack>
            <Text type="supporting">
              The only network requests are the NVIDIA driver feed and the update manifest. No
              accounts, analytics, or background uploads.
            </Text>
          </VStack>
        </Card>

        <Card padding={5}>
          <VStack gap={3}>
            <HStack hAlign="between" vAlign="center" gap={2}>
              <Heading level={3}>About</Heading>
              <Badge label={APP_VERSION} />
            </HStack>
            <Text type="supporting">
              Pixelcity Rig is an independent, MIT-licensed GPU utility for Linux, built by
              Pixelcity. It is not affiliated with or endorsed by NVIDIA.
            </Text>
            <Text type="supporting">
              Built with Tauri, React, and Astryx. NVIDIA App and GeForce Experience are proprietary
              Windows software; Pixelcity Rig does not copy or bundle them.
            </Text>
            <HStack gap={2} wrap="wrap" vAlign="center">
              <Button
                label="pixelcity.dev"
                variant="secondary"
                size="sm"
                onClick={() => onOpenUrl(PIXELCITY_URL)}
              />
              <Button
                label="Source"
                variant="secondary"
                size="sm"
                onClick={() => onOpenUrl(SOURCE_URL)}
              />
              <Text type="code">MIT License · 2026</Text>
            </HStack>
          </VStack>
        </Card>
      </Grid>
    </VStack>
  );
}
