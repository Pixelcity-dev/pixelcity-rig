import { useEffect, useRef, useState } from 'react';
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
  ArrowPathIcon,
  BoltIcon,
  CheckCircleIcon,
  CpuChipIcon,
  FireIcon,
  LockClosedIcon,
  ShieldExclamationIcon,
  XCircleIcon,
} from '@heroicons/react/24/outline';
import {
  clearClockLock,
  resetGpuTuning,
  setClockLock,
  setClockOffsets,
  setFanControl,
  setPersistence,
  setPowerLimit,
} from '../lib/api';
import { formatNumber } from '../lib/format';
import type { GpuControlStatus } from '../types';
import { PageHeading } from '../components/PageHeading';
import { StatCard } from '../components/StatCard';

type ControlProps = {
  control: GpuControlStatus | null;
  error: string | null;
  loading: boolean;
  onReload: () => Promise<void>;
};

type Feedback = { tone: 'success' | 'error'; message: string } | null;

function signed(value: number, unit: string): string {
  return `${value > 0 ? '+' : ''}${value} ${unit}`;
}

export function Control({ control, error, loading, onReload }: ControlProps) {
  const [power, setPower] = useState(0);
  const [manualFan, setManualFan] = useState(false);
  const [fanTarget, setFanTarget] = useState(30);
  const [core, setCore] = useState(0);
  const [memory, setMemory] = useState(0);
  const [lockMin, setLockMin] = useState(210);
  const [lockMax, setLockMax] = useState(3000);
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const lockInitialized = useRef(false);

  useEffect(() => {
    if (!control) {
      return;
    }
    setPower(control.powerLimitW ?? control.powerMinW ?? 0);
    setManualFan(control.fanManual ?? false);
    setFanTarget(control.fanTargetPct ?? control.fanMinPct);
    setCore(control.coreOffsetMhz ?? 0);
    setMemory(control.memoryOffsetMhz ?? 0);
  }, [control]);

  useEffect(() => {
    if (!control || lockInitialized.current) {
      return;
    }
    setLockMin(control.clockLockMinMhz);
    setLockMax(control.clockLockMaxMhz ?? control.clockLockMinMhz);
    lockInitialized.current = true;
  }, [control]);

  const run = async (key: string, action: () => Promise<void>) => {
    setBusy(key);
    setFeedback(null);
    try {
      await action();
      await onReload();
      setFeedback({
        tone: 'success',
        message: 'Applied. The values above were re-read from the GPU.',
      });
    } catch (reason) {
      setFeedback({ tone: 'error', message: String(reason) });
    } finally {
      setBusy(null);
    }
  };

  if (!control) {
    return (
      <VStack gap={4}>
        <PageHeading
          eyebrow="Live hardware control"
          title="GPU Control"
          description="Power, fan, and clock settings exposed by the NVIDIA Linux driver."
        />
        <Card padding={5}>
          <Text type="supporting">
            {error ?? (loading ? 'Reading GPU controls…' : 'No GPU control data is available.')}
          </Text>
        </Card>
      </VStack>
    );
  }

  const busyNow = busy !== null;
  const passwordless = control.passwordless;
  const adminReady = control.adminAvailable || passwordless;
  const settingsReady = control.settingsAvailable;
  const powerMin = control.powerMinW;
  const powerMax = control.powerMaxW;
  const defaultPower = control.powerDefaultW;
  const powerRange =
    powerMin !== null && powerMax !== null
      ? `${formatNumber(powerMin)}–${formatNumber(powerMax)} W`
      : 'Range unavailable';
  const fanMode =
    control.fanManual === null ? 'State unavailable' : control.fanManual ? 'Manual target' : 'Automatic curve';
  const coreText = control.coreOffsetMhz === null ? '—' : signed(control.coreOffsetMhz, 'MHz');
  const memoryText =
    control.memoryOffsetMhz === null ? '—' : signed(control.memoryOffsetMhz, 'MHz');
  const adminText = passwordless ? 'Passwordless' : adminReady ? 'Admin ready' : 'Read-only';
  const adminDetail = passwordless
    ? 'Pixelcity helper installed'
    : adminReady
      ? 'pkexec / polkit available'
      : 'pkexec not found';

  const applyPower = () => void run('power', () => setPowerLimit(power));
  const resetPower = () => {
    if (defaultPower === null) {
      return;
    }
    void run('power-reset', () => setPowerLimit(defaultPower));
  };

  return (
    <VStack gap={4}>
      <PageHeading
        eyebrow="Live hardware control"
        title="GPU Control"
        description="Power, fan, and clock settings exposed by the NVIDIA Linux driver. Writes are validated and use the installed Pixelcity helper or polkit."
        actions={
          <>
            <Badge variant={adminReady ? 'success' : 'warning'} label={adminText} />
            <Button
              label="Reset tuning"
              variant="secondary"
              icon={<Icon icon={ArrowPathIcon} size="sm" />}
              isLoading={busy === 'reset'}
              isDisabled={busyNow || !adminReady}
              onClick={() => void run('reset', resetGpuTuning)}
            />
          </>
        }
      />

      {error ? (
        <Card variant="muted" padding={4}>
          <HStack gap={3} vAlign="start">
            <Badge variant="error" label="Control" />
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
                label={feedback.tone === 'success' ? 'Applied' : 'Action failed'}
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

      <Grid columns={{ minWidth: 190, max: 4 }} gap={3}>
        <StatCard
          label="Power limit"
          value={control.powerLimitW === null ? '—' : `${formatNumber(control.powerLimitW)} W`}
          detail={`Default ${formatNumber(defaultPower)} W`}
          icon={<Icon icon={BoltIcon} size="sm" color="secondary" />}
        />
        <StatCard
          label="Fan speed"
          value={control.fanSpeedPct === null ? '—' : `${formatNumber(control.fanSpeedPct)}%`}
          detail={fanMode}
          icon={<Icon icon={FireIcon} size="sm" color="secondary" />}
        />
        <StatCard
          label="Core offset"
          value={coreText}
          detail={`Memory ${memoryText}`}
          icon={<Icon icon={CpuChipIcon} size="sm" color="secondary" />}
        />
        <StatCard
          label="Access"
          value={adminText}
          detail={adminDetail}
          icon={<Icon icon={ShieldExclamationIcon} size="sm" color="secondary" />}
        />
      </Grid>

      <Grid columns={{ minWidth: 320, max: 2 }} gap={3}>
        <Card padding={5}>
          <VStack gap={3}>
            <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
              <HStack gap={2} vAlign="center">
                <Icon icon={BoltIcon} size="md" color="accent" />
                <Heading level={3}>Power and persistence</Heading>
              </HStack>
              <Badge label={powerRange} />
            </HStack>
            <Text type="supporting">
              Lower the board power limit to cut heat and noise. Higher limits are only available
              up to the vBIOS ceiling.
            </Text>

            {powerMin !== null && powerMax !== null ? (
              <Slider
                label="Board power limit"
                value={power}
                min={powerMin}
                max={powerMax}
                step={1}
                valueDisplay="text"
                formatValue={value => `${Math.round(value)} W`}
                description={`Default ${formatNumber(defaultPower)} W · allowed ${powerRange}`}
                isDisabled={busyNow || !adminReady}
                disabledMessage="Administrator authorization is required to change the power limit."
                onChange={setPower}
              />
            ) : (
              <Text type="supporting">This driver does not expose a writable power limit.</Text>
            )}

            <HStack gap={2} wrap="wrap">
              <Button
                label="Apply power limit"
                variant="primary"
                isLoading={busy === 'power'}
                isDisabled={busyNow || !adminReady || powerMin === null}
                onClick={applyPower}
              />
              <Button
                label="Reset to default"
                variant="secondary"
                isLoading={busy === 'power-reset'}
                isDisabled={busyNow || !adminReady || defaultPower === null}
                onClick={resetPower}
              />
            </HStack>

            <Switch
              label="Persistence mode"
              description="Keep the NVIDIA kernel module loaded between commands."
              value={control.persistenceEnabled ?? false}
              isLoading={busy === 'persistence'}
              isDisabled={busyNow || !adminReady || control.persistenceEnabled === null}
              onChange={checked => {
                void run('persistence', () => setPersistence(checked));
              }}
            />
          </VStack>
        </Card>

        <Card padding={5}>
          <VStack gap={3}>
            <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
              <HStack gap={2} vAlign="center">
                <Icon icon={FireIcon} size="md" color="accent" />
                <Heading level={3}>Fan control</Heading>
              </HStack>
              <Badge label={`${formatNumber(control.fanSpeedPct)}% now`} />
            </HStack>
            <Text type="supporting">
              Manual control holds a target speed. Automatic returns the fan to the vBIOS curve.
            </Text>

            {!settingsReady ? (
              <Text type="supporting">
                {control.settingsError ??
                  'Fan control needs nvidia-settings and an X11/XWayland display.'}
              </Text>
            ) : null}

            <Switch
              label="Manual fan control"
              description="Turn on, choose a target, then apply. Some vBIOSes ignore this."
              value={manualFan}
              isLoading={busy === 'fan'}
              isDisabled={busyNow || !adminReady || !settingsReady}
              onChange={setManualFan}
            />

            <Slider
              label="Fan target"
              value={fanTarget}
              min={control.fanMinPct}
              max={control.fanMaxPct}
              step={1}
              valueDisplay="text"
              formatValue={value => `${Math.round(value)}%`}
              description="The driver enforces the fan's minimum safe speed."
              isDisabled={busyNow || !adminReady || !settingsReady || !manualFan}
              disabledMessage="Turn on manual fan control first."
              onChange={setFanTarget}
            />

            <HStack gap={2} wrap="wrap">
              <Button
                label="Apply fan"
                variant="primary"
                isLoading={busy === 'fan'}
                isDisabled={busyNow || !adminReady || !settingsReady || !manualFan}
                onClick={() => void run('fan', () => setFanControl(true, fanTarget))}
              />
              <Button
                label="Return to auto"
                variant="secondary"
                isLoading={busy === 'fan-auto'}
                isDisabled={busyNow || !adminReady || !settingsReady}
                onClick={() => void run('fan-auto', () => setFanControl(false))}
              />
            </HStack>
          </VStack>
        </Card>
      </Grid>

      <Card padding={5}>
        <VStack gap={3}>
          <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
            <HStack gap={2} vAlign="center">
              <Icon icon={CpuChipIcon} size="md" color="accent" />
              <Heading level={3}>Clock offsets</Heading>
            </HStack>
            <Badge
              variant={settingsReady ? 'success' : 'warning'}
              label={settingsReady ? 'nvidia-settings ready' : 'Unavailable'}
            />
          </HStack>
          <Text type="supporting">
            Positive offsets can raise clocks; negative offsets can reduce heat. These are offsets,
            not a voltage/frequency curve, and they reset on reboot.
          </Text>

          {!settingsReady ? (
            <Text type="supporting">
              {control.settingsError ??
                'Clock offsets need nvidia-settings and an X11/XWayland display.'}
            </Text>
          ) : null}

          <Grid columns={{ minWidth: 240, max: 2 }} gap={3}>
            <Slider
              label="Core clock offset"
              value={core}
              min={control.coreOffsetMin}
              max={control.coreOffsetMax}
              step={5}
              valueDisplay="text"
              formatValue={value => signed(value, 'MHz')}
              description={`Allowed ${control.coreOffsetMin} to ${control.coreOffsetMax} MHz`}
              isDisabled={busyNow || !adminReady || !settingsReady}
              disabledMessage="Clock offsets need nvidia-settings and administrator authorization."
              onChange={setCore}
            />
            <Slider
              label="Memory clock offset"
              value={memory}
              min={control.memoryOffsetMin}
              max={control.memoryOffsetMax}
              step={10}
              valueDisplay="text"
              formatValue={value => signed(value, 'MHz')}
              description={`Allowed ${control.memoryOffsetMin} to ${control.memoryOffsetMax} MHz`}
              isDisabled={busyNow || !adminReady || !settingsReady}
              disabledMessage="Clock offsets need nvidia-settings and administrator authorization."
              onChange={setMemory}
            />
          </Grid>

          <HStack gap={2} wrap="wrap">
            <Button
              label="Apply offsets"
              variant="primary"
              isLoading={busy === 'offsets'}
              isDisabled={busyNow || !adminReady || !settingsReady}
              onClick={() => void run('offsets', () => setClockOffsets(core, memory))}
            />
            <Button
              label="Reset offsets"
              variant="secondary"
              isLoading={busy === 'offsets-reset'}
              isDisabled={busyNow || !adminReady || !settingsReady}
              onClick={() => void run('offsets-reset', () => setClockOffsets(0, 0))}
            />
          </HStack>
        </VStack>
      </Card>

      <Card padding={5}>
        <VStack gap={3}>
          <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
            <HStack gap={2} vAlign="center">
              <Icon icon={LockClosedIcon} size="md" color="accent" />
              <Heading level={3}>Clock lock</Heading>
            </HStack>
            <Badge label={`Auto ceiling ${control.clockLockMaxMhz ?? '—'} MHz`} />
          </HStack>
          <Text type="supporting">
            Pin the graphics clock to a range with the NVIDIA driver itself. A lock holds clocks
            steady for consistency or lower heat; it does not change voltage. The driver does not
            report an active lock, so Unlock always restores automatic boost.
          </Text>

          <Grid columns={{ minWidth: 240, max: 2 }} gap={3}>
            <Slider
              label="Minimum clock"
              value={lockMin}
              min={control.clockLockMinMhz}
              max={lockMax}
              step={15}
              valueDisplay="text"
              formatValue={value => `${Math.round(value)} MHz`}
              description={`Lowest accepted clock is ${control.clockLockMinMhz} MHz`}
              isDisabled={busyNow || !adminReady || control.clockLockMaxMhz === null}
              disabledMessage="Clock lock needs administrator authorization and a supported GPU."
              onChange={setLockMin}
            />
            <Slider
              label="Maximum clock"
              value={lockMax}
              min={lockMin}
              max={control.clockLockMaxMhz ?? control.clockLockMinMhz}
              step={15}
              valueDisplay="text"
              formatValue={value => `${Math.round(value)} MHz`}
              description="The maximum is this GPU’s reported clock ceiling."
              isDisabled={busyNow || !adminReady || control.clockLockMaxMhz === null}
              disabledMessage="Clock lock needs administrator authorization and a supported GPU."
              onChange={setLockMax}
            />
          </Grid>

          <HStack gap={2} wrap="wrap">
            <Button
              label="Lock clock range"
              variant="primary"
              isLoading={busy === 'clock-lock'}
              isDisabled={busyNow || !adminReady || control.clockLockMaxMhz === null}
              onClick={() =>
                void run('clock-lock', () => setClockLock(Math.round(lockMin), Math.round(lockMax)))
              }
            />
            <Button
              label="Unlock clock"
              variant="secondary"
              isLoading={busy === 'clock-unlock'}
              isDisabled={busyNow || !adminReady}
              onClick={() => void run('clock-unlock', clearClockLock)}
            />
          </HStack>

          <Card variant="muted" padding={3}>
            <Text type="supporting">
              Clock lock uses nvidia-smi, so it works without nvidia-settings. Some vBIOSes reject
              locks; the error is shown above unchanged. Unlocking or rebooting restores the
              driver’s own boost behaviour.
            </Text>
          </Card>
        </VStack>
      </Card>

      <Card padding={5}>
        <VStack gap={3}>
          <HStack gap={2} vAlign="center">
            <Icon icon={ShieldExclamationIcon} size="md" color="accent" />
            <Heading level={3}>What this can and cannot do</Heading>
          </HStack>
          <Text type="supporting">
            NVIDIA App parity is not possible through public Linux interfaces. Pixelcity Rig
            exposes the controls the driver actually provides and labels the rest as unavailable.
          </Text>

          <Grid columns={{ minWidth: 260, max: 2 }} gap={4}>
            <VStack gap={2}>
              <Text weight="semibold">Real Linux controls</Text>
              <HStack gap={2} vAlign="start">
                <Icon icon={CheckCircleIcon} size="sm" color="success" />
                <Text type="supporting">Power limit, persistence mode, and reset</Text>
              </HStack>
              <HStack gap={2} vAlign="start">
                <Icon icon={CheckCircleIcon} size="sm" color="success" />
                <Text type="supporting">Manual fan target and automatic fan curve</Text>
              </HStack>
              <HStack gap={2} vAlign="start">
                <Icon icon={CheckCircleIcon} size="sm" color="success" />
                <Text type="supporting">Core and memory clock offsets</Text>
              </HStack>
            </VStack>

            <VStack gap={2}>
              <Text weight="semibold">Not exposed by the Linux driver</Text>
              <HStack gap={2} vAlign="start">
                <Icon icon={XCircleIcon} size="sm" color="secondary" />
                <Text type="supporting">Voltage/frequency curve editing and undervolting</Text>
              </HStack>
              <HStack gap={2} vAlign="start">
                <Icon icon={XCircleIcon} size="sm" color="secondary" />
                <Text type="supporting">DLSS overrides, RTX HDR, and ShadowPlay</Text>
              </HStack>
              <HStack gap={2} vAlign="start">
                <Icon icon={XCircleIcon} size="sm" color="secondary" />
                <Text type="supporting">Driver installation and per-game optimization profiles</Text>
              </HStack>
              <HStack gap={2} vAlign="start">
                <Icon icon={XCircleIcon} size="sm" color="secondary" />
                <Text type="supporting">Display, color, and monitor settings</Text>
              </HStack>
            </VStack>
          </Grid>

          <Card variant="muted" padding={3}>
            <Text type="supporting">
              Writes apply immediately and can reset on reboot. With the passwordless helper
              installed, changes are applied without a prompt; otherwise power and persistence use
              pkexec. Fan and offsets use nvidia-settings through XWayland. Unstable clock offsets
              can crash the driver, so increase them in small steps.
            </Text>
          </Card>
        </VStack>
      </Card>
    </VStack>
  );
}
