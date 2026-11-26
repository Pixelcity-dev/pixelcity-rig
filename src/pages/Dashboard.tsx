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
  ArrowRightIcon,
  BoltIcon,
  ChartBarIcon,
  CpuChipIcon,
  FireIcon,
  RocketLaunchIcon,
  ServerStackIcon,
} from '@heroicons/react/24/outline';
import type { DriverStatus, GpuProcess, GpuSnapshot } from '../types';
import { driverBadge, formatMemory, formatNumber } from '../lib/format';
import { CopyButton } from '../components/CopyButton';
import { PageHeading } from '../components/PageHeading';
import { Sparkline } from '../components/Sparkline';
import { StatCard } from '../components/StatCard';

type DashboardProps = {
  gpu: GpuSnapshot | null;
  history: GpuSnapshot[];
  gpuError: string | null;
  processes: GpuProcess[] | null;
  processesError: string | null;
  driver: DriverStatus | null;
  isDesktop: boolean;
  onOpenDrivers: () => void;
  onOpenGfn: () => void;
  onRefresh: () => void;
};

const processColumns = [
  { key: 'name', header: 'Process' },
  { key: 'pid', header: 'PID' },
  {
    key: 'memoryMb',
    header: 'VRAM',
    renderCell: (process: GpuProcess) => `${process.memoryMb} MB`,
  },
];

export function Dashboard({
  gpu,
  history,
  gpuError,
  processes,
  processesError,
  driver,
  isDesktop,
  onOpenDrivers,
  onOpenGfn,
  onRefresh,
}: DashboardProps) {
  const badge = driverBadge(driver?.relation);
  const vramUsed = formatMemory(gpu?.memoryUsedMb ?? 0);
  const vramTotal = formatMemory(gpu?.memoryTotalMb ?? 0);
  const vramPercent =
    gpu?.memoryTotalMb && gpu.memoryTotalMb > 0
      ? `${formatNumber((gpu.memoryUsedMb / gpu.memoryTotalMb) * 100, 0)}% in use`
      : 'Reading telemetry';
  const temperature =
    gpu?.temperatureC !== null && gpu?.temperatureC !== undefined
      ? `${formatNumber(gpu.temperatureC, 0)}°C`
      : '—';
  const power =
    gpu?.powerW !== null && gpu?.powerW !== undefined
      ? `${formatNumber(gpu.powerW, 0)} W`
      : '—';
  const fan =
    gpu?.fanPct !== null && gpu?.fanPct !== undefined
      ? `${formatNumber(gpu.fanPct, 0)}%`
      : '—';
  const pcie =
    gpu?.pcieGen !== null && gpu?.pcieGen !== undefined
      ? `Gen ${gpu.pcieGen} × ${gpu.pcieWidth ?? '—'}`
      : '—';
  const clocks =
    gpu?.coreClockMhz !== null && gpu?.coreClockMhz !== undefined
      ? `${gpu.coreClockMhz} MHz`
      : '—';

  return (
    <VStack gap={4}>
      <PageHeading
        eyebrow="Linux GPU control"
        title="Dashboard"
        description="Live telemetry, driver health, and the state of your gaming stack."
        actions={
          <>
            {!isDesktop ? <Badge variant="warning" label="Demo data" /> : null}
            <Button
              label="Refresh"
              size="sm"
              variant="secondary"
              icon={<Icon icon={ArrowPathIcon} size="sm" />}
              onClick={onRefresh}
            />
          </>
        }
      />

      {gpuError ? (
        <Card variant="muted" padding={4}>
          <HStack gap={3} vAlign="start">
            <Badge variant="error" label="GPU" />
            <VStack gap={1}>
              <Text weight="semibold">Could not read the GPU</Text>
              <Text type="supporting">{gpuError}</Text>
              <Text type="code">sudo pacman -S nvidia-utils</Text>
            </VStack>
          </HStack>
        </Card>
      ) : null}

      <Card padding={5}>
        <HStack hAlign="between" vAlign="start" gap={4} wrap="wrap">
          <VStack gap={1}>
            <Text type="label" color="accent">
              Primary GPU
            </Text>
            <Heading level={2}>{gpu?.name ?? 'Detecting GPU…'}</Heading>
            <Text type="supporting">
              {driver?.archPackage ?? 'nvidia-utils'} · {pcie}
            </Text>
            <HStack gap={2} wrap="wrap">
              <Badge variant={badge.variant} label={badge.label} />
              <Badge label={`${vramTotal} VRAM`} />
              {gpu?.driver ? <Badge label={`Driver ${gpu.driver}`} /> : null}
            </HStack>
          </VStack>
          <VStack gap={0} hAlign="end">
            <Heading level={1}>{formatNumber(gpu?.utilizationPct, 0)}%</Heading>
            <Text type="supporting">GPU utilization</Text>
          </VStack>
        </HStack>
      </Card>

      <Grid columns={{ minWidth: 180, max: 3 }} gap={3}>
        <StatCard
          label="VRAM"
          value={`${vramUsed} / ${vramTotal}`}
          detail={vramPercent}
          icon={<Icon icon={ServerStackIcon} size="sm" color="secondary" />}
        />
        <StatCard
          label="Temperature"
          value={temperature}
          detail="GPU core"
          icon={<Icon icon={FireIcon} size="sm" color="secondary" />}
        />
        <StatCard
          label="Power"
          value={power}
          detail="Board power draw"
          icon={<Icon icon={BoltIcon} size="sm" color="secondary" />}
        />
        <StatCard
          label="Fan"
          value={fan}
          detail="Fan speed"
          icon={<Icon icon={ChartBarIcon} size="sm" color="secondary" />}
        />
        <StatCard
          label="PCIe link"
          value={pcie}
          detail="Current generation and width"
          icon={<Icon icon={CpuChipIcon} size="sm" color="secondary" />}
        />
        <StatCard
          label="Graphics clock"
          value={clocks}
          detail="Current core clock"
          icon={<Icon icon={CpuChipIcon} size="sm" color="secondary" />}
        />
      </Grid>

      <Card padding={5}>
        <VStack gap={2}>
          <HStack hAlign="between" vAlign="start" wrap="wrap" gap={2}>
            <VStack gap={0}>
              <Heading level={3}>GPU activity</Heading>
              <Text type="supporting">Utilization over the last minute</Text>
            </VStack>
            <Badge label={`${history.length} samples`} />
          </HStack>
          <Sparkline
            values={history.map(sample => sample.utilizationPct ?? 0)}
            maxValue={100}
            label="GPU utilization history"
          />
        </VStack>
      </Card>

      <Card padding={0}>
        <HStack hAlign="between" vAlign="center" gap={4} padding={4} wrap="wrap">
          <VStack gap={0}>
            <Heading level={3}>GPU processes</Heading>
            <Text type="supporting">Compute apps currently using the GPU</Text>
          </VStack>
          <Badge label={`${processes?.length ?? 0} active`} />
        </HStack>
        {processesError ? (
          <VStack gap={1} padding={4}>
            <Text type="supporting">{processesError}</Text>
          </VStack>
        ) : processes && processes.length > 0 ? (
          <Table
            data={processes}
            columns={processColumns}
            idKey="pid"
            density="compact"
            hasHover
          />
        ) : (
          <VStack gap={1} padding={4}>
            <Text type="supporting">
              {processes === null
                ? 'Reading the process list…'
                : 'No compute processes are using the GPU right now.'}
            </Text>
          </VStack>
        )}
      </Card>

      <Grid columns={{ minWidth: 280, max: 2 }} gap={3}>
        <Card padding={4}>
          <VStack gap={2}>
            <HStack gap={2} vAlign="center">
              <Icon icon={RocketLaunchIcon} size="md" color="accent" />
              <Heading level={3}>GeForce NOW</Heading>
            </HStack>
            <Text type="supporting">
              Stream Fortnite from NVIDIA’s cloud. Your local GPU handles the decode; the game
              runs remotely.
            </Text>
            <HStack gap={2} wrap="wrap">
              <Button
                label="Open GeForce NOW"
                variant="primary"
                icon={<Icon icon={RocketLaunchIcon} size="sm" />}
                onClick={onOpenGfn}
              />
              <Badge variant="info" label="Cloud streaming" />
            </HStack>
          </VStack>
        </Card>

        <Card padding={4}>
          <VStack gap={2}>
            <HStack gap={2} vAlign="center">
              <Icon icon={CpuChipIcon} size="md" color="accent" />
              <Heading level={3}>Driver check</Heading>
            </HStack>
            <Text type="supporting">
              Compare the installed NVIDIA Linux driver with NVIDIA’s latest Linux release.
            </Text>
            <HStack gap={2} wrap="wrap" vAlign="center">
              <Button
                label="Review driver"
                variant="secondary"
                endContent={<Icon icon={ArrowRightIcon} size="sm" />}
                onClick={onOpenDrivers}
              />
              <CopyButton text={driver?.updateCommand ?? 'sudo pacman -Syu'} label="Copy update command" />
            </HStack>
          </VStack>
        </Card>
      </Grid>
    </VStack>
  );
}
