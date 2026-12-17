// Replaces the office plan with a fresh random one. Run: npx tsx scripts/regen-plan.ts
import { regeneratePlan } from '../src/lib/office-plan';
import { deleteImage } from '../src/lib/plan-image';

regeneratePlan().then(async (old) => {
  await deleteImage(old);
  console.log('Office plan regenerated.');
});
