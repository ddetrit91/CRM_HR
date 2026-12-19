import { SEAT_W } from '@/lib/plan-layout';

type Seated = { x: number; y: number; occupant: { id: number } | null };

// Someone at their own desk is drawn by the desk itself, not as a walking figure.
export function isSeated(p: { employeeId: number; x: number | null; y: number | null }, plan: { seats: Seated[] }) {
  const seat = plan.seats.find((s) => s.occupant?.id === p.employeeId);
  return !!seat && Math.abs(seat.x - p.x!) < SEAT_W / 2 && Math.abs(seat.y - p.y!) < 2;
}
