import {
  Calendar,
  ClipboardCheck,
  FileText,
  Layers,
  Palette,
  User,
  Wallet,
} from 'lucide-react';
import type { FieldKey } from '../shared/types.ts';

interface FieldIconProps {
  field: FieldKey;
  className?: string;
}

const ICON_PROPS = {
  size: 16,
  strokeWidth: 1.75,
  'aria-hidden': true as const,
};

export function FieldIcon({ field, className = 'shrink-0 text-slate-500' }: FieldIconProps) {
  switch (field) {
    case 'deliverables':
      return <Layers {...ICON_PROPS} className={className} />;
    case 'style':
      return <Palette {...ICON_PROPS} className={className} />;
    case 'pages':
      return <FileText {...ICON_PROPS} className={className} />;
    case 'content':
      return <User {...ICON_PROPS} className={className} />;
    case 'timeline':
      return <Calendar {...ICON_PROPS} className={className} />;
    case 'budget':
      return <Wallet {...ICON_PROPS} className={className} />;
    case 'acceptance':
      return <ClipboardCheck {...ICON_PROPS} className={className} />;
  }
}
