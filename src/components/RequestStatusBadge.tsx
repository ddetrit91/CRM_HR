import { useTranslations } from 'next-intl';
import type { RequestStatus } from '@/lib/request-rules';

const STYLE: Record<RequestStatus, string> = {
  new: 'bg-accent/15 text-accent',
  assigned: 'bg-warn/15 text-warn',
  in_progress: 'bg-ok/15 text-ok',
  done: 'bg-off/15 text-off',
};

export default function RequestStatusBadge({ status }: { status: RequestStatus }) {
  const t = useTranslations('reqStatus');
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${STYLE[status]}`}>{t(status)}</span>;
}
