import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { requireAdmin } from '@/lib/auth';
import { getEmployee, listSeats } from '@/lib/employees';
import EmployeeForm from '@/components/EmployeeForm';

export default async function EditEmployeePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireAdmin();
  const { id } = await params;
  const n = Number(id);
  const employee = Number.isInteger(n) ? await getEmployee(n) : null;
  if (!employee) notFound();
  const t = await getTranslations('employees');
  return (
    <section className="mx-auto max-w-6xl space-y-6">
      <h1 className="title">{t('editTitle')}</h1>
      <EmployeeForm employee={employee} seats={await listSeats()} isMe={employee.id === user.id} />
    </section>
  );
}
