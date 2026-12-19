import { useTranslations } from 'next-intl';
import type { RequestStatus } from '@/lib/request-rules';

const STYLE: Record<RequestStatus, string> = {
  new: 'border-danger text-danger',
  assigned: 'border-lamp text-warn',
  in_progress: 'border-ok text-ok',
  done: 'border-border text-muted',
};

export default function RequestStatusBadge({ status }: { status: RequestStatus }) {
  const t = useTranslations('reqStatus');
  return <span className={`inline-flex whitespace-nowrap rounded-md border px-2.5 py-0.5 text-sm ${STYLE[status]}`}>{t(status)}</span>;
}
