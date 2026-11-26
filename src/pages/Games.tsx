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
  ClipboardDocumentIcon,
  PlayIcon,
  RocketLaunchIcon,
} from '@heroicons/react/24/outline';
import type { GamingProfileState, GamingStack, SteamGame } from '../types';
import { formatLastPlayed, formatSize, launchOptions } from '../lib/format';
import { CopyButton } from '../components/CopyButton';
import { PageHeading } from '../components/PageHeading';

type GamesProps = {
  games: SteamGame[] | null;
  error: string | null;
  stack: GamingStack | null;
  gaming: GamingProfileState | null;
  loading: boolean;
  isDesktop: boolean;
  onRefresh: () => void;
  onLaunchGfn: () => void;
};

type GameRow = SteamGame & { options: string };

const gameColumns = [
  { key: 'name', header: 'Game' },
  { key: 'appid', header: 'App ID' },
  {
    key: 'sizeOnDisk',
    header: 'Size',
    renderCell: (game: GameRow) => formatSize(game.sizeOnDisk),
  },
  {
    key: 'lastPlayed',
    header: 'Last played',
    renderCell: (game: GameRow) => formatLastPlayed(game.lastPlayed),
  },
  {
    key: 'options',
    header: 'Steam launch options',
    renderCell: (game: GameRow) => (
      <HStack gap={2} vAlign="center" wrap="wrap">
        <Text type="code">{game.options}</Text>
        <CopyButton text={game.options} label="Copy" />
      </HStack>
    ),
  },
];

export function Games({
  games,
  error,
  stack,
  gaming,
  loading,
  isDesktop,
  onRefresh,
  onLaunchGfn,
}: GamesProps) {
  const options = gaming?.launchOptions ?? launchOptions(stack);
  const rows: GameRow[] = (games ?? []).map(game => ({ ...game, options }));

  const tools = [
    { name: 'Steam', detail: 'Library and Proton', installed: stack?.steam },
    { name: 'MangoHud', detail: 'Performance overlay', installed: stack?.mangohud },
    { name: 'GameMode', detail: 'CPU and GPU tuning', installed: stack?.gamemode },
    { name: 'GeForce NOW', detail: 'Cloud streaming', installed: stack?.geforceNow },
  ];

  return (
    <VStack gap={4}>
      <PageHeading
        eyebrow="Linux gaming"
        title="Games"
        description="Your Steam library, the launch options that make it faster, and the cloud fallback."
        actions={
          <>
            {!isDesktop ? <Badge variant="warning" label="Demo library" /> : null}
            <Button
              label="Rescan"
              variant="secondary"
              isLoading={loading}
              icon={<Icon icon={ArrowPathIcon} size="sm" />}
              onClick={onRefresh}
            />
          </>
        }
      />

      <Grid columns={{ minWidth: 190, max: 4 }} gap={3}>
        {tools.map(tool => (
          <Card key={tool.name} padding={4}>
            <HStack hAlign="between" vAlign="center" gap={2}>
              <VStack gap={0}>
                <Text weight="semibold">{tool.name}</Text>
                <Text type="supporting">{tool.detail}</Text>
              </VStack>
              <Badge
                variant={tool.installed ? 'success' : 'neutral'}
                label={tool.installed ? 'Ready' : 'Missing'}
              />
            </HStack>
          </Card>
        ))}
      </Grid>

      <Card padding={0}>
        <HStack hAlign="between" vAlign="center" padding={4} gap={4} wrap="wrap">
          <VStack gap={0}>
            <Heading level={3}>Steam library</Heading>
            <Text type="supporting">
              Scanned from the local Steam app manifests. Nothing leaves your machine.
            </Text>
          </VStack>
          <Badge label={`${rows.length} games`} />
        </HStack>

        {error ? (
          <VStack gap={1} padding={4}>
            <Text type="supporting">{error}</Text>
          </VStack>
        ) : loading && rows.length === 0 ? (
          <VStack gap={1} padding={4}>
            <Text type="supporting">Scanning Steam libraries…</Text>
          </VStack>
        ) : rows.length === 0 ? (
          <VStack gap={1} padding={4}>
            <Text weight="semibold">No Steam games found</Text>
            <Text type="supporting">
              Pixelcity Rig looks in ~/.steam/steam, ~/.local/share/Steam, and any extra library
              folders listed in libraryfolders.vdf.
            </Text>
          </VStack>
        ) : (
          <Table
            data={rows}
            columns={gameColumns}
            idKey="appid"
            density="compact"
            hasHover
          />
        )}
      </Card>

      <Grid columns={{ minWidth: 300, max: 2 }} gap={3}>
        <Card padding={5}>
          <VStack gap={3}>
            <HStack gap={2} vAlign="center">
              <Icon icon={ClipboardDocumentIcon} size="md" color="accent" />
              <Heading level={3}>Apply launch options</Heading>
            </HStack>
            <VStack gap={2}>
              <HStack gap={2} vAlign="start">
                <Badge label="1" />
                <Text type="supporting">Open the game’s Properties in Steam.</Text>
              </HStack>
              <HStack gap={2} vAlign="start">
                <Badge label="2" />
                <Text type="supporting">Paste the copied options into Launch Options.</Text>
              </HStack>
              <HStack gap={2} vAlign="start">
                <Badge label="3" />
                <Text type="supporting">Launch the game and open the MangoHud overlay.</Text>
              </HStack>
            </VStack>
            <Card variant="muted" padding={3}>
              <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                <Text type="code">{options}</Text>
                <CopyButton text={options} label="Copy all" />
              </HStack>
            </Card>
            {!stack?.mangohud || !stack?.gamemode ? (
              <Text type="supporting">
                Some tools are missing. Install them with{' '}
                <Text type="code">sudo pacman -S mangohud gamemode</Text>.
              </Text>
            ) : null}
          </VStack>
        </Card>

        <Card padding={5}>
          <VStack gap={3}>
            <HStack gap={2} vAlign="center">
              <Icon icon={RocketLaunchIcon} size="md" color="accent" />
              <Heading level={3}>Fortnite without Windows</Heading>
            </HStack>
            <Text type="supporting">
              Fortnite is not available natively on Linux yet. GeForce NOW runs the Windows build
              on NVIDIA’s servers and streams it to Arch.
            </Text>
            <HStack gap={2} wrap="wrap" vAlign="center">
              <Badge
                variant={stack?.geforceNow ? 'success' : 'neutral'}
                label={stack?.geforceNow ? 'GeForce NOW installed' : 'GeForce NOW missing'}
              />
              <Button
                label="Launch GeForce NOW"
                variant="primary"
                icon={<Icon icon={PlayIcon} size="sm" />}
                onClick={onLaunchGfn}
              />
            </HStack>
            <Text type="supporting">
              Native Fortnite on Linux still depends on Epic’s EAC Linux v2 rollout. There is no
              release date.
            </Text>
          </VStack>
        </Card>
      </Grid>
    </VStack>
  );
}
