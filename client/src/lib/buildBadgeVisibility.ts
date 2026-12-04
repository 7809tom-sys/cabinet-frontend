/**
 * The diagnostic build stamp is for internal pages. The distributor preview is
 * shared with prospects, so the stamp stays off that route and its sections.
 */
export function shouldShowBuildBadge(pathname: string): boolean {
  const path = pathname.split("?")[0]?.split("#")[0] ?? pathname;
  return path !== "/distributor-preview" && !path.startsWith("/distributor-preview/");
}
