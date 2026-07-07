import { useState, useCallback, useRef } from 'react';
import {
  Container,
  Title,
  Text,
  AppShell,
  Group,
  ActionIcon,
  useMantineColorScheme,
  Space,
  Alert,
  Button,
  useMantineTheme,
} from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { IconSun, IconMoon, IconRefresh, IconAlertCircle } from '@tabler/icons-react';
import Papa from 'papaparse';
import UploadZone from './components/UploadZone';
import VirtualTable from './components/VirtualTable';
import StepIndicator from './components/StepIndicator';
import ConfirmBar from './components/ConfirmBar';
import StatsCard from './components/StatsCard';
import type { CsvData, TransformResponse, Step } from './types';

// Use relative URLs by default (works when frontend is served by the same origin,
// e.g. Express server in production, or Vite proxy in development).
// Override with VITE_API_BASE env var if the backend is on a different origin.
const API_BASE = import.meta.env.VITE_API_BASE || '';

export default function App() {
  const { colorScheme, toggleColorScheme } = useMantineColorScheme();
  const theme = useMantineTheme();
  const isDark = colorScheme === 'dark';
  const isLargeScreen = useMediaQuery('(min-width: 1440px)');
  const isSmallScreen = useMediaQuery('(max-width: 640px)');
  const isTinyScreen = useMediaQuery('(max-width: 480px)');

  const [step, setStep] = useState<Step>('upload');
  const [csvData, setCsvData] = useState<CsvData | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [result, setResult] = useState<TransformResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const progressRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stepIndex = ['upload', 'preview', 'processing', 'result'].indexOf(step);

  const handleFileSelected = useCallback((file: File) => {
    setError(null);
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const parsed = Papa.parse(text, {
        header: true,
        skipEmptyLines: true,
        dynamicTyping: false,
      });

      if (parsed.errors.length > 0 && parsed.data.length === 0) {
        setError(`Failed to parse CSV: ${parsed.errors[0].message}`);
        return;
      }

      const headers = parsed.meta.fields || [];
      const rows = parsed.data as Record<string, string>[];

      if (rows.length === 0) {
        setError('The CSV file contains no data rows.');
        return;
      }

      setCsvData({ headers, rows });
      setStep('preview');
    };
    reader.onerror = () => {
      setError('Failed to read the file.');
    };
    reader.readAsText(file);
  }, []);

  const handleConfirm = useCallback(async () => {
    if (!csvData) return;

    setStep('processing');
    setIsProcessing(true);
    setProgress(0);
    setError(null);

    // Simulate progress while waiting
    progressRef.current = setInterval(() => {
      setProgress((prev) => Math.min(prev + Math.random() * 15, 90));
    }, 500);

    try {
      // Convert rows back to CSV string for the API
      const headers = csvData.headers;
      const csvLines = [
        headers.join(','),
        ...csvData.rows.map((row) =>
          headers.map((h) => {
            const val = row[h] ?? '';
            return val.includes(',') || val.includes('"') || val.includes('\n')
              ? `"${val.replace(/"/g, '""')}"`
              : val;
          }).join(','),
        ),
      ];
      const csvContent = csvLines.join('\n');

      const formData = new FormData();
      formData.append('file', new Blob([csvContent], { type: 'text/csv' }), fileName || 'data.csv');

      const res = await fetch(`${API_BASE}/transform`, {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(errBody.error || `Server returned ${res.status}`);
      }

      const data: TransformResponse = await res.json();
      setResult(data);
      setProgress(100);
      setStep('result');
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred');
      setStep('preview');
    } finally {
      setIsProcessing(false);
      if (progressRef.current) {
        clearInterval(progressRef.current);
        progressRef.current = null;
      }
    }
  }, [csvData, fileName]);

  const handleReset = useCallback(() => {
    setStep('upload');
    setCsvData(null);
    setFileName('');
    setResult(null);
    setError(null);
    setIsProcessing(false);
    setProgress(0);
  }, []);

  return (
    <AppShell
      header={{ height: isTinyScreen ? 50 : isLargeScreen ? 72 : 60 }}
      padding={isTinyScreen ? 'xs' : isSmallScreen ? 'sm' : isLargeScreen ? 'xl' : 'md'}
      styles={{
        main: {
          backgroundColor: 'var(--mantine-color-body)',
        },
      }}
    >
      <AppShell.Header>
        <Group h="100%" px={isTinyScreen ? 'xs' : isLargeScreen ? 'xl' : 'md'} justify="space-between" wrap="nowrap">
          <Group gap={isTinyScreen ? 4 : isLargeScreen ? 'md' : 'xs'} wrap="nowrap">
            <Title
              order={isTinyScreen ? 5 : isLargeScreen ? 3 : 4}
              style={{ fontFamily: 'monospace', whiteSpace: 'nowrap' }}
            >
              CSV → CRM
            </Title>
            {!isTinyScreen && (
              <Text size={isLargeScreen ? 'md' : 'xs'} c="dimmed" visibleFrom="sm">
                AI-Powered Data Transformation
              </Text>
            )}
          </Group>
          <Group gap={isTinyScreen ? 2 : isLargeScreen ? 'sm' : 'xs'} wrap="nowrap">
            {step !== 'upload' && (
              <ActionIcon variant="subtle" onClick={handleReset} title="Start over" size={isTinyScreen ? 'sm' : isLargeScreen ? 'lg' : 'md'}>
                <IconRefresh size={isTinyScreen ? 16 : isLargeScreen ? 22 : 18} />
              </ActionIcon>
            )}
            <ActionIcon variant="subtle" onClick={() => toggleColorScheme()} title="Toggle theme" size={isTinyScreen ? 'sm' : isLargeScreen ? 'lg' : 'md'}>
              {isDark ? <IconSun size={isTinyScreen ? 16 : isLargeScreen ? 22 : 18} /> : <IconMoon size={isTinyScreen ? 16 : isLargeScreen ? 22 : 18} />}
            </ActionIcon>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Main>
        <Container
          size={isLargeScreen ? '90rem' : 'xl'}
          py={isTinyScreen ? 'sm' : isLargeScreen ? '2rem' : 'xl'}
          px={isTinyScreen ? 0 : undefined}
        >
          <StepIndicator active={stepIndex} />

          <Space h={isTinyScreen ? 'md' : isLargeScreen ? '2rem' : 'xl'} />

          {error && (
            <>
              <Alert
                icon={<IconAlertCircle size={isLargeScreen ? 22 : 18} />}
                title="Error"
                color="red"
                withCloseButton
                onClose={() => setError(null)}
                styles={{
                  root: { marginLeft: isTinyScreen ? 0 : undefined, marginRight: isTinyScreen ? 0 : undefined },
                }}
              >
                <Text size={isTinyScreen ? 'sm' : isLargeScreen ? 'lg' : 'md'}>{error}</Text>
              </Alert>
              <Space h="md" />
            </>
          )}

          {/* Step 1: Upload */}
          {step === 'upload' && (
            <UploadZone
              onFileSelected={handleFileSelected}
              hasFile={false}
            />
          )}

          {/* Step 2: Preview */}
          {step === 'preview' && csvData && (
            <>
              <UploadZone
                onFileSelected={handleFileSelected}
                hasFile
                fileName={fileName}
              />
              <Space h="md" />
              <VirtualTable
                headers={csvData.headers}
                rows={csvData.rows}
                maxHeight={isTinyScreen ? 300 : isSmallScreen ? 400 : isLargeScreen ? 600 : 450}
                caption="Preview of uploaded data — no AI processing has been performed yet"
              />
              <Space h="md" />
              <ConfirmBar
                rowCount={csvData.rows.length}
                onConfirm={handleConfirm}
                isProcessing={false}
                progress={0}
              />
            </>
          )}

          {/* Step 3: Processing */}
          {step === 'processing' && csvData && (
            <>
              <VirtualTable
                headers={csvData.headers}
                rows={csvData.rows.slice(0, 5)}
                maxHeight={isTinyScreen ? 200 : isLargeScreen ? 350 : 250}
                caption="Processing — preview of first 5 rows"
              />
              <Space h="md" />
              <ConfirmBar
                rowCount={csvData.rows.length}
                onConfirm={handleConfirm}
                isProcessing
                progress={progress}
              />
            </>
          )}

          {/* Step 4: Result */}
          {step === 'result' && result && (
            <>
              <StatsCard
                total={result.stats.total}
                transformed={result.stats.transformed}
                skipped={result.stats.skipped}
                elapsedMs={result.stats.elapsedMs}
              />
              <Space h="md" />
              <VirtualTable
                headers={result.output.headers}
                rows={result.output.rows}
                maxHeight={isTinyScreen ? 350 : isSmallScreen ? 450 : isLargeScreen ? 700 : 500}
                caption="CRM-transformed records"
              />
              <Space h="md" />
              <Group justify="center">
                <Button
                  variant="light"
                  leftSection={<IconRefresh size={isLargeScreen ? 22 : 18} />}
                  onClick={handleReset}
                  fullWidth={isTinyScreen}
                  size={isTinyScreen ? 'sm' : isLargeScreen ? 'lg' : 'md'}
                >
                  Transform Another File
                </Button>
              </Group>
            </>
          )}
        </Container>
      </AppShell.Main>
    </AppShell>
  );
}
