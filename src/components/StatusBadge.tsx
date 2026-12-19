import { useTranslations } from 'next-intl';
import type { Status } from '@/lib/employees';

export default function StatusBadge({ status }: { status: Status }) {
  const t = useTranslations('status');
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-sm ${status === 'in' ? 'font-medium text-text' : 'text-muted'}`}>
      <span aria-hidden className={`status-dot status-dot-${status}`} />
      {t(status)}
    </span>
  );
}
