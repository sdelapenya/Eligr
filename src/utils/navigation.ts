import { Href, router } from "expo-router";

const OPTIONS_ROUTE = "/(tabs)" as Href;

/**
 * Keeps a single rental detail in the stack. Rapid repeated taps therefore
 * cannot leave two identical detail screens that make Back appear broken.
 */
export function openRentalDetail(rentalId: string) {
  router.push(`/rental/${rentalId}` as Href, { dangerouslySingular: true });
}

/** Returns to the real origin, with a predictable fallback for deep links. */
export function goBackOrOptions() {
  if (router.canGoBack()) {
    router.back();
    return;
  }

  router.replace(OPTIONS_ROUTE);
}

/** Leaves a nested workflow without stacking another copy of a main tab. */
export function goToMainRoute(route: Href) {
  router.dismissTo(route);
}
