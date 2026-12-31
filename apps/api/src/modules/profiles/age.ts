/** Whole years between a birth date (`2008-12-30`) and today, by the calendar in UTC. */
export function ageOn(birthDate: string, today: Date): number {
  const born = new Date(birthDate);
  const years = today.getUTCFullYear() - born.getUTCFullYear();
  const months = today.getUTCMonth() - born.getUTCMonth();
  const days = today.getUTCDate() - born.getUTCDate();
  const hadBirthday = months > 0 || (months === 0 && days >= 0);

  return hadBirthday ? years : years - 1;
}
