import { Stepper } from '@mantine/core';
import { IconUpload, IconEye, IconPlayerPlay, IconChartBar } from '@tabler/icons-react';
import type { Step } from '../types';

interface StepIndicatorProps {
  active: number;
}

const steps: { label: string; description: string; step: Step }[] = [
  { label: 'Upload', description: 'Select CSV file', step: 'upload' },
  { label: 'Preview', description: 'Review data', step: 'preview' },
  { label: 'Processing', description: 'AI transformation', step: 'processing' },
  { label: 'Result', description: 'CRM output', step: 'result' },
];

const icons = [IconUpload, IconEye, IconPlayerPlay, IconChartBar];

export default function StepIndicator({ active }: StepIndicatorProps) {
  return (
    <Stepper
      active={active}
      size="sm"
      styles={{
        stepBody: {
          '@media (max-width: 640px)': {
            display: 'none',
          },
        },
      }}
    >
      {steps.map((s, i) => {
        const Icon = icons[i];
        return (
          <Stepper.Step
            key={s.step}
            label={s.label}
            description={s.description}
            icon={<Icon size={16} />}
            allowStepSelect={false}
          />
        );
      })}
    </Stepper>
  );
}
