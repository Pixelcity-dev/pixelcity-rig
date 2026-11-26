import type { ReactNode } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';

type StatCardProps = {
  label: string;
  value: string;
  detail: string;
  icon?: ReactNode;
};

export function StatCard({ label, value, detail, icon }: StatCardProps) {
  return (
    <Card padding={4}>
      <VStack gap={1}>
        <HStack hAlign="between" vAlign="center" gap={2}>
          <Text type="label" color="secondary">
            {label}
          </Text>
          {icon}
        </HStack>
        <Heading level={3}>{value}</Heading>
        <Text type="supporting">{detail}</Text>
      </VStack>
    </Card>
  );
}
