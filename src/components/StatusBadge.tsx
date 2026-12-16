import { useTranslations } from 'next-intl';
import type { Status } from '@/lib/employees';

const STYLE: Record<Status, string> = {
  in: 'bg-ok/15 text-ok',
  out: 'bg-warn/15 text-warn',
  off: 'bg-off/15 text-off',
};

export default function StatusBadge({ status }: { status: Status }) {
  const t = useTranslations('status');
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${STYLE[status]}`}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {t(status)}
    </span>
  );
}
