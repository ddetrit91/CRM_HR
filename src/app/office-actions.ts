'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/auth';
import { parseLayout } from '@/lib/plan-layout';
import { regeneratePlan, saveLayout } from '@/lib/office-plan';
import { deleteImage } from '@/lib/plan-image';

export type SavePlanResult = { ok: boolean; error?: string };

export async function savePlanAction(json: string): Promise<SavePlanResult> {
  await requireAdmin();
  const parsed = parseLayout(typeof json === 'string' ? json : '');
  if (!parsed.ok) return { ok: false, error: parsed.error };
  const err = await saveLayout(parsed.value);
  if (err) return { ok: false, error: err };
  revalidatePath('/office');
  return { ok: true };
}

export async function regeneratePlanAction(): Promise<SavePlanResult> {
  await requireAdmin();
  await deleteImage(await regeneratePlan());
  revalidatePath('/office');
  return { ok: true };
}
