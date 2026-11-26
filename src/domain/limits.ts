export const FREE_TIER_LIMITS = {
  activeSearches: 1,
  // Kept only to read backups from earlier versions. The app has no paid plan
  // yet, so blocking a real search after five listings is misleading.
  rentalOptions: Number.MAX_SAFE_INTEGER,
} as const;

export function canAddRentalOption(_count: number, _isPremium: boolean) {
  return true;
}

export function canReactivateFromDiscarded(_activeCount: number, _isPremium: boolean) {
  return true;
}
