import { getTranslations } from 'next-intl/server';
import { requireAdmin } from '@/lib/auth';
import { listSeats } from '@/lib/employees';
import EmployeeForm from '@/components/EmployeeForm';

export default async function NewEmployeePage() {
  await requireAdmin();
  const t = await getTranslations('employees');
  return (
    <section className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">{t('newTitle')}</h1>
      <EmployeeForm employee={null} seats={await listSeats()} />
    </section>
  );
}
