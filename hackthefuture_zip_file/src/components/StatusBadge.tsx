import { AlertCircle, CheckCircle2, XCircle } from 'lucide-react';
import type { Status } from '../shared/types.ts';

interface StatusBadgeProps {
  status: Status;
  unverified?: boolean;
}

const STATUS_STYLES: Record<Status, { wrapper: string; label: string }> = {
  confirmed: {
    wrapper: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    label: 'Confirmed',
  },
  unclear: {
    wrapper: 'bg-amber-50 text-amber-800 border-amber-200',
    label: 'Unclear',
  },
  missing: {
    wrapper: 'bg-rose-50 text-rose-800 border-rose-200',
    label: 'Missing',
  },
};

function StatusIcon({ status }: { status: Status }) {
  const iconProps = {
    size: 14,
    strokeWidth: 1.75,
    'aria-hidden': true as const,
    className: 'shrink-0',
  };

  if (status === 'confirmed') return <CheckCircle2 {...iconProps} />;
  if (status === 'unclear') return <AlertCircle {...iconProps} />;
  return <XCircle {...iconProps} />;
}

export function StatusBadge({ status, unverified = false }: StatusBadgeProps) {
  const style = STATUS_STYLES[status];
  const label = status === 'unclear' && unverified ? 'Unclear (unverified)' : style.label;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${style.wrapper}`}
    >
      <StatusIcon status={status} />
      <span>{label}</span>
    </span>
  );
}
