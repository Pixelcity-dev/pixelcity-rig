import type { ReactNode } from 'react';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';

type PageHeadingProps = {
  eyebrow?: string;
  title: string;
  description: string;
  actions?: ReactNode;
};

export function PageHeading({ eyebrow, title, description, actions }: PageHeadingProps) {
  return (
    <HStack hAlign="between" vAlign="start" gap={4} wrap="wrap">
      <VStack gap={1}>
        {eyebrow ? (
          <Text type="label" color="accent">
            {eyebrow}
          </Text>
        ) : null}
        <Heading level={1}>{title}</Heading>
        <Text type="body" color="secondary">
          {description}
        </Text>
      </VStack>
      {actions ? (
        <HStack gap={2} wrap="wrap">
          {actions}
        </HStack>
      ) : null}
    </HStack>
  );
}
