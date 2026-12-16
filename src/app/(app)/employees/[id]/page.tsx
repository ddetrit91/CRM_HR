import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { requireAdmin } from '@/lib/auth';
import { getEmployee, listSeats } from '@/lib/employees';
import EmployeeForm from '@/components/EmployeeForm';

export default async function EditEmployeePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const n = Number(id);
  const employee = Number.isInteger(n) ? await getEmployee(n) : null;
  if (!employee) notFound();
  const t = await getTranslations('employees');
  return (
    <section className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">{t('editTitle')}</h1>
      <EmployeeForm employee={employee} seats={await listSeats()} />
    </section>
  );
}
