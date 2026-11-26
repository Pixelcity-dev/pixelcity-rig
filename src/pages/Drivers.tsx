import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import {
  ArrowPathIcon,
  ArrowTopRightOnSquareIcon,
  CheckCircleIcon,
  InformationCircleIcon,
  ShieldCheckIcon,
} from '@heroicons/react/24/outline';
import type { DriverStatus } from '../types';
import { driverBadge, formatChecked } from '../lib/format';
import { CopyButton } from '../components/CopyButton';
import { PageHeading } from '../components/PageHeading';

type DriversProps = {
  driver: DriverStatus | null;
  loading: boolean;
  onReload: () => void;
  onOpenUrl: (url: string) => void;
};

export function Drivers({ driver, loading, onReload, onOpenUrl }: DriversProps) {
  const badge = driverBadge(driver?.relation);

  return (
    <VStack gap={4}>
      <PageHeading
        eyebrow="Driver health"
        title="Drivers"
        description="NVIDIA’s Linux driver is unified. There is no Game Ready branding here — just the current kernel module."
        actions={
          <Button
            label="Check again"
            variant="secondary"
            isLoading={loading}
            icon={<Icon icon={ArrowPathIcon} size="sm" />}
            onClick={onReload}
          />
        }
      />

      {!driver ? (
        <Card padding={5}>
          <Text type="supporting">Checking NVIDIA’s Linux driver feed…</Text>
        </Card>
      ) : (
        <>
          <Grid columns={{ minWidth: 240, max: 3 }} gap={3}>
            <Card padding={4}>
              <VStack gap={1}>
                <Text type="label" color="secondary">
                  Installed
                </Text>
                <Heading level={2}>{driver.installed}</Heading>
                <Text type="supporting">{driver.archPackage ?? 'nvidia-utils not found'}</Text>
              </VStack>
            </Card>
            <Card padding={4}>
              <VStack gap={1}>
                <Text type="label" color="secondary">
                  Latest Linux release
                </Text>
                <Heading level={2}>{driver.latest ?? '—'}</Heading>
                <Text type="supporting">
                  {driver.latest ? 'download.nvidia.com' : 'Feed unavailable'}
                </Text>
              </VStack>
            </Card>
            <Card padding={4}>
              <VStack gap={2}>
                <Text type="label" color="secondary">
                  Status
                </Text>
                <Badge variant={badge.variant} label={badge.label} />
                <Text type="supporting">Checked at {formatChecked(driver.checkedAt)}</Text>
              </VStack>
            </Card>
          </Grid>

          {driver.error ? (
            <Card variant="muted" padding={4}>
              <HStack gap={3} vAlign="start">
                <Badge variant="warning" label="Offline" />
                <VStack gap={1}>
                  <Text weight="semibold">Could not reach NVIDIA’s driver feed</Text>
                  <Text type="supporting">{driver.error}</Text>
                  <Text type="supporting">
                    The installed version above still comes from nvidia-smi, so the rest of the app
                    keeps working.
                  </Text>
                </VStack>
              </HStack>
            </Card>
          ) : null}

          <Grid columns={{ minWidth: 300, max: 2 }} gap={3}>
            <Card padding={5}>
              <VStack gap={3}>
                <HStack gap={2} vAlign="center">
                  <Icon icon={ShieldCheckIcon} size="md" color="accent" />
                  <Heading level={3}>Update on Arch</Heading>
                </HStack>
                <Text type="supporting">
                  Use a full system upgrade so nvidia-open, nvidia-utils, and the kernel module stay
                  in sync. A partial upgrade can break the module.
                </Text>
                <Card variant="muted" padding={3}>
                  <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                    <Text type="code">{driver.updateCommand}</Text>
                    <CopyButton text={driver.updateCommand} />
                  </HStack>
                </Card>
                <Button
                  label="Open NVIDIA driver downloads"
                  variant="secondary"
                  endContent={<Icon icon={ArrowTopRightOnSquareIcon} size="sm" />}
                  onClick={() => onOpenUrl(driver.downloadUrl)}
                />
              </VStack>
            </Card>

            <Card padding={5}>
              <VStack gap={3}>
                <HStack gap={2} vAlign="center">
                  <Icon icon={InformationCircleIcon} size="md" color="accent" />
                  <Heading level={3}>Why this isn’t NVIDIA App</Heading>
                </HStack>
                <VStack gap={2}>
                  <HStack gap={2} vAlign="start">
                    <Icon icon={CheckCircleIcon} size="sm" color="success" />
                    <Text type="supporting">
                      NVIDIA App and GeForce Experience are proprietary Windows applications. They
                      do not exist for Linux.
                    </Text>
                  </HStack>
                  <HStack gap={2} vAlign="start">
                    <Icon icon={CheckCircleIcon} size="sm" color="success" />
                    <Text type="supporting">
                      Pixelcity Rig reads the same local sources: nvidia-smi, NVML, pacman, and the
                      Linux driver feed.
                    </Text>
                  </HStack>
                  <HStack gap={2} vAlign="start">
                    <Icon icon={CheckCircleIcon} size="sm" color="success" />
                    <Text type="supporting">
                      Display configuration on Wayland belongs to KDE System Settings. Pixelcity Rig
                      uses nvidia-settings only for optional fan and clock-offset controls.
                    </Text>
                  </HStack>
                </VStack>
              </VStack>
            </Card>
          </Grid>
        </>
      )}
    </VStack>
  );
}
