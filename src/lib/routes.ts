/** The app's own page for a CVE (the CVEs tab), so advisory pages link in-app, not out. */
export function cvePath(cveId: string): string {
  return `/cves/${encodeURIComponent(cveId)}`;
}
