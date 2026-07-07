import { Group, Button, Text, Paper, Progress, Box } from '@mantine/core';
import { IconArrowRight, IconLoader2 } from '@tabler/icons-react';

interface ConfirmBarProps {
  rowCount: number;
  onConfirm: () => void;
  isProcessing: boolean;
  progress: number;
}

export default function ConfirmBar({
  rowCount,
  onConfirm,
  isProcessing,
  progress,
}: ConfirmBarProps) {
  return (
    <Paper withBorder p="md">
      {isProcessing ? (
        <>
          <Group justify="space-between" mb="xs">
            <Group gap="xs">
              <IconLoader2 size={18} className="spin" />
              <Text fw={600}>Processing {rowCount.toLocaleString()} rows with AI...</Text>
            </Group>
            <Text size="sm" c="dimmed">
              {Math.round(progress)}%
            </Text>
          </Group>
          <Progress value={progress} animated striped color="violet" size="md" />
          <Text size="xs" c="dimmed" mt={4}>
            This may take a moment depending on the number of rows
          </Text>
        </>
      ) : (
        <Group justify="space-between">
          <Box>
            <Text fw={600}>{rowCount.toLocaleString()} rows ready</Text>
            <Text size="sm" c="dimmed">
              Click confirm to start AI-powered CRM transformation
            </Text>
          </Box>
          <Button
            size="lg"
            variant="gradient"
            gradient={{ from: 'violet', to: 'grape' }}
            rightSection={<IconArrowRight size={18} />}
            onClick={onConfirm}
          >
            Confirm Import
          </Button>
        </Group>
      )}
    </Paper>
  );
}
