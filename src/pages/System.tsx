import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Table } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import {
  ArrowPathIcon,
  ComputerDesktopIcon,
  ShieldCheckIcon,
} from '@heroicons/react/24/outline';
import type { SystemInfo } from '../types';
import { CopyButton } from '../components/CopyButton';
import { PageHeading } from '../components/PageHeading';

type SystemProps = {
  info: SystemInfo | null;
  error: string | null;
  loading: boolean;
  onRefresh: () => void;
};

const systemColumns = [
  { key: 'label', header: 'Property' },
  { key: 'value', header: 'Value' },
];

type SystemRow = { id: string; label: string; value: string };

export function System({ info, error, loading, onRefresh }: SystemProps) {
  const rows: SystemRow[] = info
    ? [
        { id: 'os', label: 'Operating system', value: info.os },
        { id: 'kernel', label: 'Kernel', value: info.kernel },
        { id: 'session', label: 'Session', value: `${info.session} · ${info.desktop}` },
        { id: 'cpu', label: 'CPU', value: info.cpu },
        { id: 'ram', label: 'Memory', value: info.ram },
        { id: 'gpu', label: 'GPU', value: info.gpuPci },
        { id: 'driver', label: 'Driver', value: info.driver },
        { id: 'package', label: 'Driver package', value: info.driverPackage ?? 'Not found' },
        { id: 'cuda', label: 'CUDA', value: info.cuda },
        { id: 'iommu', label: 'IOMMU groups', value: String(info.iommuGroups) },
        { id: 'secureboot', label: 'Secure Boot', value: info.secureBoot },
        { id: 'tpm', label: 'TPM', value: info.tpm },
        {
          id: 'gfn',
          label: 'GeForce NOW',
          value: info.geforceNow ? 'Installed' : 'Not installed',
        },
      ]
    : [];

  const report = rows.map(row => `${row.label}: ${row.value}`).join('\n');
  const secureBoot = info?.secureBoot === 'Enabled';
  const tpmReady = info?.tpm.includes('TPM 2.0') ?? false;
  const iommuReady = (info?.iommuGroups ?? 0) > 0;

  return (
    <VStack gap={4}>
      <PageHeading
        eyebrow="Machine profile"
        title="System"
        description="The kernel, GPU, firmware security, and compatibility facts Pixelcity Rig can read locally."
        actions={
          <>
            <CopyButton text={report} label="Copy report" />
            <Button
              label="Refresh"
              variant="secondary"
              isLoading={loading}
              icon={<Icon icon={ArrowPathIcon} size="sm" />}
              onClick={onRefresh}
            />
          </>
        }
      />

      {error ? (
        <Card variant="muted" padding={4}>
          <HStack gap={3} vAlign="start">
            <Badge variant="error" label="System" />
            <Text type="supporting">{error}</Text>
          </HStack>
        </Card>
      ) : null}

      <Grid columns={{ minWidth: 220, max: 3 }} gap={3}>
        <Card padding={4}>
          <VStack gap={2}>
            <HStack hAlign="between" gap={2} vAlign="center">
              <Text type="label" color="secondary">
                Secure Boot
              </Text>
              <Icon icon={ShieldCheckIcon} size="sm" color="secondary" />
            </HStack>
            <Badge
              variant={secureBoot ? 'success' : 'warning'}
              label={info?.secureBoot ?? 'Unknown'}
            />
            <Text type="supporting">
              {secureBoot
                ? 'Signed boot chain is active.'
                : 'EAC Linux v2 will require this to be enabled.'}
            </Text>
          </VStack>
        </Card>

        <Card padding={4}>
          <VStack gap={2}>
            <HStack hAlign="between" gap={2} vAlign="center">
              <Text type="label" color="secondary">
                TPM
              </Text>
              <Icon icon={ShieldCheckIcon} size="sm" color="secondary" />
            </HStack>
            <Badge variant={tpmReady ? 'success' : 'warning'} label={info?.tpm ?? 'Unknown'} />
            <Text type="supporting">
              {tpmReady ? 'TPM 2.0 is available.' : 'TPM 2.0 is required for EAC Linux v2.'}
            </Text>
          </VStack>
        </Card>

        <Card padding={4}>
          <VStack gap={2}>
            <HStack hAlign="between" gap={2} vAlign="center">
              <Text type="label" color="secondary">
                IOMMU
              </Text>
              <Icon icon={ComputerDesktopIcon} size="sm" color="secondary" />
            </HStack>
            <Badge
              variant={iommuReady ? 'success' : 'warning'}
              label={`${info?.iommuGroups ?? 0} groups`}
            />
            <Text type="supporting">
              {iommuReady
                ? 'VFIO passthrough is available.'
                : 'Enable IOMMU in firmware for passthrough.'}
            </Text>
          </VStack>
        </Card>
      </Grid>

      <Card padding={0}>
        <HStack hAlign="between" vAlign="center" padding={4} gap={4} wrap="wrap">
          <VStack gap={0}>
            <Heading level={3}>Hardware and OS</Heading>
            <Text type="supporting">Read from /proc, /sys, lspci, and nvidia-smi.</Text>
          </VStack>
          <CopyButton text={report} label="Copy all" />
        </HStack>
        {rows.length > 0 ? (
          <Table
            data={rows}
            columns={systemColumns}
            idKey="id"
            density="compact"
            dividers="rows"
          />
        ) : (
          <VStack gap={1} padding={4}>
            <Text type="supporting">Reading system information…</Text>
          </VStack>
        )}
      </Card>

      <Card variant="muted" padding={4}>
        <VStack gap={2}>
          <HStack gap={2} vAlign="center">
            <Badge variant="info" label="Fortnite" />
            <Text weight="semibold">EAC Linux v2 readiness</Text>
          </HStack>
          <Text type="supporting">
            Epic’s native Linux plan requires Secure Boot, TPM 2.0, a signed kernel, measured boot,
            IOMMU, kernel lockdown, and the BPF LSM. This machine has TPM 2.0 and IOMMU; Secure
            Boot is {info?.secureBoot?.toLowerCase() ?? 'unknown'}. Arch is not yet on Epic’s
            officially supported distro list, so native Fortnite remains wait-and-see.
          </Text>
          <Text type="supporting">
            GeForce NOW is the working path today. The native Fortnite client still has no release
            date.
          </Text>
        </VStack>
      </Card>
    </VStack>
  );
}
