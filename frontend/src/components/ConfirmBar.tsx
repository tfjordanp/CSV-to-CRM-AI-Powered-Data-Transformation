import { Group, Button, Text, Paper, Progress, Box } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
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
  const isLargeScreen = useMediaQuery('(min-width: 1440px)');
  const isTinyScreen = useMediaQuery('(max-width: 480px)');

  return (
    <Paper withBorder p={isTinyScreen ? 'sm' : isLargeScreen ? 'xl' : 'md'}>
      {isProcessing ? (
        <>
          <Group justify="space-between" mb="xs" wrap="nowrap">
            <Group gap="xs" wrap="nowrap">
              <IconLoader2 size={isTinyScreen ? 16 : isLargeScreen ? 24 : 18} className="spin" />
              <Text fw={600} size={isTinyScreen ? 'sm' : isLargeScreen ? 'lg' : 'md'}>
                Processing {rowCount.toLocaleString()} rows...
              </Text>
            </Group>
            <Text size={isLargeScreen ? 'md' : 'sm'} c="dimmed">
              {Math.round(progress)}%
            </Text>
          </Group>
          <Progress value={progress} animated striped color="violet" size={isTinyScreen ? 'sm' : isLargeScreen ? 'lg' : 'md'} />
          <Text size="xs" c="dimmed" mt={4}>
            This may take a moment depending on the number of rows
          </Text>
        </>
      ) : (
        <Group
          justify={isTinyScreen ? 'center' : 'space-between'}
          gap={isTinyScreen ? 'sm' : isLargeScreen ? 'xl' : 'md'}
        >
          <Box>
            <Text fw={600} size={isTinyScreen ? 'sm' : isLargeScreen ? 'lg' : 'md'}>
              {rowCount.toLocaleString()} rows ready
            </Text>
            <Text size={isLargeScreen ? 'md' : 'sm'} c="dimmed">
              Click confirm to start AI-powered CRM transformation
            </Text>
          </Box>
          <Button
            size={isTinyScreen ? 'md' : isLargeScreen ? 'xl' : 'lg'}
            variant="gradient"
            gradient={{ from: 'violet', to: 'grape' }}
            rightSection={<IconArrowRight size={isTinyScreen ? 16 : isLargeScreen ? 24 : 18} />}
            onClick={onConfirm}
            fullWidth={isTinyScreen}
          >
            Confirm Import
          </Button>
        </Group>
      )}
    </Paper>
  );
}
