import { Group, Paper, Text, Center, SimpleGrid } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { IconCheck, IconX, IconArrowsSort, IconClock } from '@tabler/icons-react';

interface StatsCardProps {
  total: number;
  transformed: number;
  skipped: number;
  elapsedMs: number;
}

interface StatItemProps {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  color: string;
}

function StatItem({ icon, label, value, color }: StatItemProps) {
  return (
    <Paper withBorder p="md" style={{ flex: 1, minWidth: 0 }}>
      <Group gap="xs" mb={4} wrap="nowrap">
        <Center
          style={{
            width: 32,
            height: 32,
            borderRadius: 'var(--mantine-radius-sm)',
            backgroundColor: `var(--mantine-color-${color}-1)`,
            flexShrink: 0,
          }}
        >
          {icon}
        </Center>
        <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
          {label}
        </Text>
      </Group>
      <Text fw={700} size="xl" c={color}>
        {typeof value === 'number' ? value.toLocaleString() : value}
      </Text>
    </Paper>
  );
}

export default function StatsCard({ total, transformed, skipped, elapsedMs }: StatsCardProps) {
  const isSmallScreen = useMediaQuery('(max-width: 640px)');

  if (isSmallScreen) {
    return (
      <SimpleGrid cols={2} spacing="sm" verticalSpacing="sm">
        <StatItem
          icon={<IconArrowsSort size={18} color="var(--mantine-color-violet-6)" />}
          label="Total"
          value={total}
          color="violet"
        />
        <StatItem
          icon={<IconCheck size={18} color="var(--mantine-color-teal-6)" />}
          label="Imported"
          value={transformed}
          color="teal"
        />
        <StatItem
          icon={<IconX size={18} color="var(--mantine-color-red-6)" />}
          label="Skipped"
          value={skipped}
          color="red"
        />
        <StatItem
          icon={<IconClock size={18} color="var(--mantine-color-blue-6)" />}
          label="Duration"
          value={`${elapsedMs}ms`}
          color="blue"
        />
      </SimpleGrid>
    );
  }

  return (
    <Group gap="md" wrap="wrap">
      <StatItem
        icon={<IconArrowsSort size={18} color="var(--mantine-color-violet-6)" />}
        label="Total"
        value={total}
        color="violet"
      />
      <StatItem
        icon={<IconCheck size={18} color="var(--mantine-color-teal-6)" />}
        label="Imported"
        value={transformed}
        color="teal"
      />
      <StatItem
        icon={<IconX size={18} color="var(--mantine-color-red-6)" />}
        label="Skipped"
        value={skipped}
        color="red"
      />
      <StatItem
        icon={<IconClock size={18} color="var(--mantine-color-blue-6)" />}
        label="Duration"
        value={`${elapsedMs}ms`}
        color="blue"
      />
    </Group>
  );
}
