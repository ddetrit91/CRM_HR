import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { requireWorking } from '@/lib/auth';
import { listEmployees } from '@/lib/employees';
import StatusBadge from '@/components/StatusBadge';

export default async function EmployeesPage() {
  const user = await requireWorking();
  const isAdmin = user.role === 'admin';
  const t = await getTranslations('employees');
  const roles = await getTranslations('roles');
  const people = await listEmployees();

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">{t('title')}</h1>
        {isAdmin && <Link href="/employees/new" className="btn btn-primary">+ {t('add')}</Link>}
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-muted">
            <tr>
              <th className="p-3 font-medium">{t('name')}</th>
              <th className="p-3 font-medium">{t('position')}</th>
              {isAdmin && <th className="p-3 font-medium">{t('login')}</th>}
              <th className="p-3 font-medium">{t('seat')}</th>
              <th className="p-3 font-medium">{t('role')}</th>
              <th className="p-3" />
            </tr>
          </thead>
          <tbody>
            {people.map((p) => (
              <tr key={p.id} className="border-b border-border/60 last:border-0">
                <td className="p-3 font-medium">{p.fullName}</td>
                <td className="p-3">{p.position}</td>
                {isAdmin && <td className="p-3 font-mono text-xs">{p.login}</td>}
                <td className="p-3">{p.seatLabel ?? '—'}</td>
                <td className="p-3">{roles(p.role)}</td>
                <td className="p-3 text-right">
                  {isAdmin ? (
                    <Link href={`/employees/${p.id}`} className="btn btn-ghost !py-1 text-sm">{t('edit')}</Link>
                  ) : (
                    <StatusBadge status={p.status} />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
