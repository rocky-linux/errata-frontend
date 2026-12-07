export interface NvdCve {
  cve_id: string;
  description?: string | null;
  cvss_v2_score?: string | null;
  cvss_v2_vector?: string | null;
  cvss_v3_score?: string | null;
  cvss_v3_vector?: string | null;
  cvss_v4_score?: string | null;
  cvss_v4_vector?: string | null;
  cwe?: string | null;
  references?: Array<{ url?: string; source?: string; tags?: string[] }> | null;
  epss_score?: string | null;
  epss_percentile?: string | null;
  exploit_maturity?: string | null;
  exploit_count?: number;
  kev_listed?: boolean;
  kev_date_added?: string | null;
  kev_due_date?: string | null;
  kev_ransomware?: string | null;
  cpes?: string[] | null;
  published_at?: string | null;
  last_modified_at?: string | null;
  fetched_at?: string | null;
}

export interface NvdCveListResponse {
  items: NvdCve[];
  missing: string[];
}

export type CvssSeverityLabel =
  | "NONE"
  | "LOW"
  | "MEDIUM"
  | "HIGH"
  | "CRITICAL";

export function cvssScoreToSeverity(score: number | null): CvssSeverityLabel {
  if (score === null || Number.isNaN(score)) return "NONE";
  if (score === 0) return "NONE";
  if (score < 4) return "LOW";
  if (score < 7) return "MEDIUM";
  if (score < 9) return "HIGH";
  return "CRITICAL";
}

/**
 * Placeholder text that Apollo can return where a CVSS value or CWE belongs. Hydra-ingested
 * advisories store "UNKNOWN" for missing scores, vectors and CWEs.
 */
const PLACEHOLDER = /^(unknown|n\/a|na|none|null|-|—)$/i;

/** The stored text, or null for empty or placeholder values such as "UNKNOWN". */
export function storedText(raw?: string | null): string | null {
  const text = raw?.trim();
  return text && !PLACEHOLDER.test(text) ? text : null;
}

/** A plain decimal CVSS score ("9.8"), else null. "UNKNOWN", "" and " " are not scores. */
export function parseScore(raw?: string | null): number | null {
  if (raw === undefined || raw === null || !/^\s*\d+(\.\d+)?\s*$/.test(raw)) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

/** A CVSS v3 vector with at least an attack-vector metric, else null. */
export function cvssVector(raw?: string | null): string | null {
  const text = storedText(raw);
  return text && /(^|\/)AV:[NALP](\/|$)/.test(text) ? text : null;
}

/** "CVSS v3.0" or "CVSS v3.1" from a vector prefix; "CVSS v3" when there is none. */
export function cvssV3Label(vector?: string | null): string {
  const match = vector?.match(/^CVSS:3\.([01])\//);
  return match ? `CVSS v3.${match[1]}` : "CVSS v3";
}

/** Decode CVSS v3.x vector metrics into display labels. */
export function parseCvss3Metrics(
  vector?: string | null
): Record<string, string> {
  if (!vector) return {};
  const parts = vector.split("/");
  const map: Record<string, string> = {};
  for (const part of parts) {
    const [k, v] = part.split(":");
    if (k && v && k !== "CVSS") map[k] = v;
  }

  const av: Record<string, string> = {
    N: "Network",
    A: "Adjacent",
    L: "Local",
    P: "Physical",
  };
  const ac: Record<string, string> = { L: "Low", H: "High" };
  const pr: Record<string, string> = {
    N: "None",
    L: "Low",
    H: "High",
  };
  const ui: Record<string, string> = { N: "None", R: "Required" };
  const scope: Record<string, string> = {
    U: "Unchanged",
    C: "Changed",
  };
  const cia: Record<string, string> = {
    N: "None",
    L: "Low",
    H: "High",
  };

  return {
    "Attack Vector": av[map.AV] ?? map.AV ?? "—",
    "Attack Complexity": ac[map.AC] ?? map.AC ?? "—",
    "Privileges Required": pr[map.PR] ?? map.PR ?? "—",
    "User Interaction": ui[map.UI] ?? map.UI ?? "—",
    Scope: scope[map.S] ?? map.S ?? "—",
    "Confidentiality Impact": cia[map.C] ?? map.C ?? "—",
    "Integrity Impact": cia[map.I] ?? map.I ?? "—",
    "Availability Impact": cia[map.A] ?? map.A ?? "—",
  };
}

export function severityColor(label: CvssSeverityLabel): string {
  switch (label) {
    case "NONE":
      return "gray.400";
    case "LOW":
      return "green.400";
    case "MEDIUM":
      return "yellow.400";
    case "HIGH":
      return "orange.400";
    case "CRITICAL":
      return "red.500";
  }
}

/** Marker position 0–100 for the severity gauge. */
export function severityGaugePercent(score: number | null): number {
  if (score === null) return 0;
  return Math.min(100, Math.max(0, (score / 10) * 100));
}

export function nvdDetailUrl(cveId: string): string {
  return `https://nvd.nist.gov/vuln/detail/${encodeURIComponent(cveId)}`;
}

export function mitreCveUrl(cveId: string): string {
  return `https://www.cve.org/CVERecord?id=${encodeURIComponent(cveId)}`;
}

/** Red Hat's CVE page; its paths are lower case. */
export function redHatCveUrl(cveId: string): string {
  return `https://access.redhat.com/security/cve/${encodeURIComponent(cveId.toLowerCase())}`;
}

/** MITRE CWE definition URL for IDs like ``CWE-22`` or ``22``. */
export function cweDetailUrl(cweId: string): string | null {
  const m = cweId.trim().match(/^(?:CWE-)?(\d+)$/i);
  if (!m) return null;
  return `https://cwe.mitre.org/data/definitions/${m[1]}.html`;
}

export function splitCweIds(raw?: string | null): string[] {
  if (!storedText(raw)) return [];
  return (raw as string)
    .split(/[,;/]+/)
    .map((s) => s.trim())
    .filter((s) => storedText(s) !== null);
}

/**
 * The NVD record's exploit maturity, or null when it is only a default. The vuls exporter
 * stores Unproven when NVD has no vector to read; that is not an assessment.
 */
export function nvdExploitMaturity(item?: NvdCve | null): string | null {
  const stored = storedText(item?.exploit_maturity);
  return stored === "Unproven" && !cvssVector(item?.cvss_v3_vector) ? null : stored;
}

export function pickPrimaryNvd(items: NvdCve[]): NvdCve | undefined {
  if (!items.length) return undefined;
  return [...items].sort((a, b) => {
    const sa = parseScore(a.cvss_v3_score) ?? parseScore(a.cvss_v2_score) ?? -1;
    const sb = parseScore(b.cvss_v3_score) ?? parseScore(b.cvss_v2_score) ?? -1;
    return sb - sa;
  })[0];
}

/** The CVSS fields an advisory stores for one of its CVEs (Red Hat's per-advisory score). */
export interface AdvisoryCveScore {
  cvss3BaseScore?: string | null;
  cvss3ScoringVector?: string | null;
}

/** The CVSS v3 score to show for a CVE on an advisory page, and where it came from. */
export interface AdvisoryCvss {
  score: number | null;
  vector: string | null;
  /** "advisory": the advisory's stored (Red Hat) score; "nvd": NVD, used only as a fallback. */
  source: "advisory" | "nvd" | null;
}

/**
 * Red Hat's per-advisory CVSS is the score for the advisory. Use the advisory's stored score
 * and vector, and NVD's only when the advisory has no score for the CVE. Only one score is
 * ever returned: NVD's value is never shown beside Red Hat's. The vector always comes from the
 * same source as the score, so the metrics match the number.
 */
export function advisoryCvss(
  cve?: AdvisoryCveScore | null,
  nvd?: NvdCve | null
): AdvisoryCvss {
  const advisoryScore = parseScore(cve?.cvss3BaseScore);
  if (advisoryScore !== null) {
    return {
      score: advisoryScore,
      vector: cvssVector(cve?.cvss3ScoringVector),
      source: "advisory",
    };
  }
  const nvdScore = parseScore(nvd?.cvss_v3_score);
  const nvdVector = cvssVector(nvd?.cvss_v3_vector);
  if (nvdScore !== null || nvdVector) {
    return { score: nvdScore, vector: nvdVector, source: "nvd" };
  }
  const advisoryVector = cvssVector(cve?.cvss3ScoringVector);
  return {
    score: null,
    vector: advisoryVector,
    source: advisoryVector ? "advisory" : null,
  };
}

/**
 * Hover text for a score that is NVD's fallback, else undefined. The fallback is not labelled
 * visibly: the page shows one score per CVE, and Red Hat's is the default.
 */
export function cvssFallbackTitle(cvss?: AdvisoryCvss | null): string | undefined {
  return cvss?.source === "nvd" && cvss.score !== null
    ? "Score from NVD; Red Hat has none"
    : undefined;
}

/** The CVE the advisory header describes, its CVSS v3 to show, and NVD's record for enrichment. */
export interface PrimaryAdvisoryCve<C> {
  cveId: string;
  /** The advisory's CVE row; undefined only when the header falls back to an NVD record alone. */
  cve?: C;
  cvss: AdvisoryCvss;
  nvd?: NvdCve;
}

/**
 * The CVE for the advisory header, chosen so NVD can never outrank Red Hat:
 * 1. the CVE with the highest advisory (Red Hat) score, if any CVE on the advisory has one;
 * 2. otherwise the CVE with the highest NVD v3 score (the fallback);
 * 3. otherwise no v3 score exists anywhere: the NVD record pickPrimaryNvd picks, so the header
 *    still shows NVD's EPSS and exploit data, with no v3 score.
 * Ties keep the advisory's CVE order. Undefined when there is nothing to show.
 */
export function pickPrimaryAdvisoryCve<C extends AdvisoryCveScore & { name: string }>(
  cves: C[],
  nvdFor: (cveId: string) => NvdCve | undefined
): PrimaryAdvisoryCve<C> | undefined {
  let best: PrimaryAdvisoryCve<C> | undefined;
  for (const cve of cves) {
    const score = parseScore(cve.cvss3BaseScore);
    if (score === null) continue;
    if (!best || score > (best.cvss.score ?? -1)) {
      const nvd = nvdFor(cve.name);
      best = { cveId: cve.name, cve, cvss: advisoryCvss(cve, nvd), nvd };
    }
  }
  if (best) return best;

  for (const cve of cves) {
    const nvd = nvdFor(cve.name);
    const cvss = advisoryCvss(cve, nvd);
    if (cvss.score === null) continue;
    if (!best || cvss.score > (best.cvss.score ?? -1)) best = { cveId: cve.name, cve, cvss, nvd };
  }
  if (best) return best;

  const records = cves.map((c) => nvdFor(c.name)).filter((n): n is NvdCve => Boolean(n));
  const nvd = pickPrimaryNvd(records);
  if (!nvd) return undefined;
  const cve = cves.find((c) => c.name.toUpperCase() === nvd.cve_id.toUpperCase());
  return { cveId: cve?.name ?? nvd.cve_id, cve, cvss: advisoryCvss(cve, nvd), nvd };
}

/** CVSS temporal exploit-maturity ladder (1–4 filled dots). */
export const EXPLOIT_MATURITY_LEVELS = [
  "Unproven",
  "Proof-of-Concept",
  "Functional",
  "High",
] as const;

export function exploitMaturityRank(label?: string | null): number {
  if (!label) return 0;
  const n = label.trim().toLowerCase();
  if (
    n === "unproven" ||
    n === "unreported" ||
    n === "u" ||
    n === "not defined" ||
    n === "x"
  ) {
    return 1;
  }
  if (n.includes("proof") || n === "poc" || n === "p") return 2;
  if (n.includes("functional") || n === "f") return 3;
  if (
    n === "high" ||
    n === "h" ||
    n.includes("weapon") ||
    n.includes("attacked") ||
    n === "a"
  ) {
    return 4;
  }
  return 1;
}
