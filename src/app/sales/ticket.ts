/** R05: the seats that are left, with the ones taken by pending and confirmed tickets already counted. */
export function availableSeats(capacity: number, occupied: number): number {
  return Math.max(0, capacity - occupied);
}
