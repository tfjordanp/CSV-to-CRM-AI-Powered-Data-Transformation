import { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { Box, Text, Group, Center, Paper, useMantineTheme } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { IconUpload, IconFileTypeCsv, IconCheck } from '@tabler/icons-react';

interface UploadZoneProps {
  onFileSelected: (file: File) => void;
  hasFile: boolean;
  fileName?: string;
}

export default function UploadZone({ onFileSelected, hasFile, fileName }: UploadZoneProps) {
  const theme = useMantineTheme();
  const isLargeScreen = useMediaQuery('(min-width: 1440px)');
  const isTinyScreen = useMediaQuery('(max-width: 480px)');

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles.length > 0) {
        onFileSelected(acceptedFiles[0]);
      }
    },
    [onFileSelected],
  );

  const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone({
    onDrop,
    accept: {
      'text/csv': ['.csv'],
      'application/vnd.ms-excel': ['.csv'],
    },
    maxFiles: 1,
    multiple: false,
  });

  if (hasFile) {
    return (
      <Paper
        withBorder
        style={{
          borderColor: 'var(--mantine-color-teal-6)',
          borderWidth: 2,
          backgroundColor: 'var(--mantine-color-teal-0)',
        }}
      >
        <Group gap={isTinyScreen ? 'xs' : isLargeScreen ? 'lg' : 'md'} wrap="nowrap">
          <Center
            style={{
              width: isTinyScreen ? 36 : isLargeScreen ? 60 : 48,
              height: isTinyScreen ? 36 : isLargeScreen ? 60 : 48,
              borderRadius: 'var(--mantine-radius-md)',
              backgroundColor: 'var(--mantine-color-teal-1)',
              flexShrink: 0,
            }}
          >
            <IconCheck size={isTinyScreen ? 18 : isLargeScreen ? 28 : 24} color="var(--mantine-color-teal-6)" />
          </Center>
          <Box style={{ flex: 1, minWidth: 0 }}>
            <Text fw={600} size={isTinyScreen ? 'sm' : isLargeScreen ? 'lg' : 'md'} truncate>
              {fileName || 'File selected'}
            </Text>
            <Text size={isLargeScreen ? 'md' : 'sm'} c="dimmed">
              CSV file ready for preview
            </Text>
          </Box>
        </Group>
      </Paper>
    );
  }

  return (
    <Paper
      withBorder
      {...getRootProps()}
      style={{
        cursor: 'pointer',
        borderStyle: 'dashed',
        borderWidth: 2,
        borderColor: isDragReject
          ? 'var(--mantine-color-red-6)'
          : isDragActive
            ? 'var(--mantine-color-violet-6)'
            : 'var(--mantine-color-default-border)',
        backgroundColor: isDragActive
          ? 'var(--mantine-color-violet-0)'
          : 'var(--mantine-color-body)',
        transition: 'all 0.2s ease',
      }}
    >
      <input {...getInputProps()} />
      <Center>
        <Box style={{ textAlign: 'center' }} py={isTinyScreen ? 'md' : isLargeScreen ? 'xl' : undefined}>
          <IconUpload
            size={isTinyScreen ? 32 : isLargeScreen ? 64 : 48}
            stroke={1.5}
            color={
              isDragReject
                ? 'var(--mantine-color-red-6)'
                : theme.colors.violet[6]
            }
          />
          <Text fw={600} size={isTinyScreen ? 'md' : isLargeScreen ? 'xl' : 'lg'} mt="md">
            {isDragActive
              ? isDragReject
                ? 'Invalid file type'
                : 'Drop your CSV here'
              : 'Upload a CSV file'}
          </Text>
          <Text size={isLargeScreen ? 'md' : 'sm'} c="dimmed" mt="xs">
            Drag & drop or click to browse
          </Text>
          <Group gap="xs" justify="center" mt="md">
            <IconFileTypeCsv size={isLargeScreen ? 20 : 16} />
            <Text size={isLargeScreen ? 'sm' : 'xs'} c="dimmed">
              Only .csv files are accepted
            </Text>
          </Group>
        </Box>
      </Center>
    </Paper>
  );
}
