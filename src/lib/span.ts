type MeText = (key: 'minutes' | 'hours', values: Record<string, number>) => string;

// 45 -> "45 мин", 752 -> "12 ч 32 мин"
export const spanText = (me: MeText, minutes: number) =>
  minutes < 60 ? me('minutes', { minutes }) : me('hours', { h: Math.floor(minutes / 60), m: minutes % 60 });
