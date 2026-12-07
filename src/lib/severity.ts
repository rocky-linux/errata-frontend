const RED_HAT_TERMS: Record<string, string> = {
  critical: "Critical",
  important: "Important",
  high: "Important",
  moderate: "Moderate",
  medium: "Moderate",
  low: "Low",
  none: "None",
};

/**
 * A severity or CVSS band in Red Hat's terms (Low, Moderate, Important, Critical), for display
 * only. The CVSS bands and the tracker API say Medium and High; request and filter values keep
 * those, only the text shown changes. Anything else, such as "Awaiting analysis", is unchanged.
 */
export function displaySeverity(value?: string | null): string {
  if (!value) return "";
  return RED_HAT_TERMS[value.trim().toLowerCase()] ?? value;
}
