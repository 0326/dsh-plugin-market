export interface ScanBaseline {
	dshVersion: string;
	cordisVersion: string;
}

/** A result belongs to its saved scan, not to whichever versions the registry uses today. */
export function scanBaseline(metadata: unknown, revision: string | null): ScanBaseline | null {
	if (metadata && typeof metadata === "object" && "compatibilityBaseline" in metadata) {
		const baseline = metadata.compatibilityBaseline;
		if (baseline && typeof baseline === "object" && "dshVersion" in baseline && "cordisVersion" in baseline &&
			typeof baseline.dshVersion === "string" && baseline.dshVersion.trim() &&
			typeof baseline.cordisVersion === "string" && baseline.cordisVersion.trim()) {
			return { dshVersion: baseline.dshVersion, cordisVersion: baseline.cordisVersion };
		}
	}
	const match = revision?.match(/^.+?\+dsh\.([\w.+-]+)\.cordis\.([\w.+-]+)$/);
	return match ? { dshVersion: match[1], cordisVersion: match[2] } : null;
}

export function differsFromRegistry(scan: ScanBaseline, current: ScanBaseline | null | undefined): boolean {
	return Boolean(current && (scan.dshVersion !== current.dshVersion || scan.cordisVersion !== current.cordisVersion));
}
