/** Typed client for the dsh-plugin market API. */

import type { ScanBaseline } from "../../shared/scan-compatibility";

export interface PluginListItem {
	owner: string;
	repo: string;
	fullName: string;
	description: string | null;
	stars: number;
	verificationStatus: string;
	compatibilityStatus: string;
	securityStatus: string;
	maintenanceStatus: string;
	riskLevel: string;
	packageName: string | null;
	latestCommitSha: string | null;
	pluginTypesJson?: string | null;
	metadataJson?: string | null;
	updatedAt: string | null;
	previewImageUrl: string | null;
}

export interface Finding {
	category: string;
	code: string;
	severity: string;
	title: string;
	detail?: string;
	filePath?: string;
	evidence?: Record<string, unknown>;
}

export interface PluginDetail extends PluginListItem {
	htmlUrl: string;
	forks: number;
	licenseSpdx: string | null;
	featured: number;
	metadataJson: string | null;
	scannerVersion: string | null;
	registryBaseline?: ScanBaseline | null;
	scannedAt: string | null;
	findings: Finding[];
}

export interface PluginReadme {
	owner: string;
	repo: string;
	path: string;
	language: "zh" | "en" | "unknown";
	fallback: boolean;
	ref: string;
	html: string;
	sourceUrl: string;
}

export interface RegistryStats {
	/** Backward-compatible alias for discovered repositories. */
	total: number;
	githubTotal: number | null;
	discovered: number;
	scanned: number;
	detected: number;
	verified: number;
	featured: number;
	updatedThisWeek: number;
	lastScanAt: string | null;
	discoveryCheckedAt: string | null;
}

export interface CompatibilityBaseline {
	dshVersion: string;
	cordisVersion: string;
	checkedAt: string;
}

export interface RegistryContext {
	stats: RegistryStats;
	scannerVersion: string;
	baseline: CompatibilityBaseline | null;
}

export interface HomePayload {
	context: RegistryContext;
	featured: PluginListItem[];
	latest: PluginListItem[];
	popular: PluginListItem[];
	capabilities: string[];
}

export interface ScanRow {
	id: number;
	commitSha: string;
	scannerVersion: string;
	status: string;
	startedAt: string;
	completedAt: string | null;
	errorCode: string | null;
}

export interface PluginEvent {
	owner: string;
	repo: string;
	fullName: string;
	eventType: string;
	previousValue: string | null;
	nextValue: string | null;
	createdAt: string;
}

export interface Publisher {
	owner: string;
	repos: PluginListItem[];
	totalStars: number;
	verifiedCount: number;
}

const API = "/api";

async function get<T>(path: string): Promise<T> {
	const res = await fetch(API + path);
	if (!res.ok) {
		let code = "api_error";
		try { code = ((await res.json()) as { error?: string }).error ?? code; } catch { /* non-JSON upstream response */ }
		throw new Error(code);
	}
	return (await res.json()) as T;
}

export type Sort = "updated" | "stars" | "new" | "trending";

export interface ListPluginsOptions {
	q?: string;
	verified?: boolean;
	installable?: boolean;
	featured?: boolean;
	status?: string;
	capability?: string;
	pluginType?: string;
	compatibility?: string;
	risk?: string;
	sort?: Sort;
	limit?: number;
	offset?: number;
	/** Skip the expensive COUNT query when the caller only needs preview items. */
	includeTotal?: boolean;
}

export interface PluginListResponse { items: PluginListItem[]; total: number; limit: number; offset: number; hasMore: boolean }

export function listPlugins(opts: ListPluginsOptions = {}): Promise<PluginListResponse> {
	const params = new URLSearchParams();
	if (opts.q) params.set("q", opts.q);
	if (opts.verified) params.set("verified", "1");
	if (opts.installable) params.set("installable", "1");
	if (opts.featured) params.set("featured", "1");
	if (opts.status) params.set("status", opts.status);
	if (opts.capability) params.set("capability", opts.capability);
	if (opts.pluginType) params.set("pluginType", opts.pluginType);
	if (opts.compatibility) params.set("compatibility", opts.compatibility);
	if (opts.risk) params.set("risk", opts.risk);
	if (opts.sort) params.set("sort", opts.sort);
	if (opts.limit !== undefined) params.set("limit", String(opts.limit));
	if (opts.offset !== undefined) params.set("offset", String(opts.offset));
	if (opts.includeTotal === false) params.set("total", "0");
	const qs = params.toString();
	return get<PluginListResponse>("/plugins" + (qs ? "?" + qs : ""));
}

export function getPlugin(owner: string, repo: string): Promise<PluginDetail> {
	return get<PluginDetail>("/plugins/" + encodeURIComponent(owner) + "/" + encodeURIComponent(repo));
}

export async function getPluginReadme(owner: string, repo: string, lang: "zh" | "en"): Promise<PluginReadme | null> {
	const path = "/plugins/" + encodeURIComponent(owner) + "/" + encodeURIComponent(repo) + "/readme?lang=" + encodeURIComponent(lang);
	const res = await fetch(API + path);
	if (res.status === 404) return null;
	if (!res.ok) {
		if (res.status === 404) return null;
		let code = "api_error";
		try { code = ((await res.json()) as { error?: string }).error ?? code; } catch { /* non-JSON upstream response */ }
		throw new Error(code);
	}
	return (await res.json()) as PluginReadme;
}

export function getScans(owner: string, repo: string): Promise<{ scans: ScanRow[] }> {
	return get<{ scans: ScanRow[] }>("/plugins/" + encodeURIComponent(owner) + "/" + encodeURIComponent(repo) + "/scans");
}

export function getStats(): Promise<RegistryStats> {
	return get<RegistryStats>("/stats");
}

export function getRegistryContext(): Promise<RegistryContext> {
	return get<RegistryContext>("/context");
}

export function getHome(): Promise<HomePayload> {
	return get<HomePayload>("/home");
}

export function getPluginEvents(): Promise<{ items: PluginEvent[] }> {
	return get<{ items: PluginEvent[] }>("/changes");
}

export function getPublisher(owner: string): Promise<Publisher> {
	return get<Publisher>("/publishers/" + encodeURIComponent(owner));
}

export function getCategories(): Promise<{ capabilities: string[]; pluginTypes: string[]; capabilityCounts: Record<string, number>; trendingAvailable: boolean }> {
	return get<{ capabilities: string[]; pluginTypes: string[]; capabilityCounts: Record<string, number>; trendingAvailable: boolean }>("/categories");
}

export function submitPlugin(url: string): Promise<{ owner: string; repo: string; status: string }> {
	return fetch(API + "/submit", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ url }),
	}).then(async (res) => {
		if (!res.ok) throw new Error("submit failed " + res.status);
		return (await res.json()) as { owner: string; repo: string; status: string };
	});
}

export function installCommand(owner: string, repo: string, sha: string | null): string {
	if (sha) return "dsh plugin --profile web add github:" + owner + "/" + repo + "#" + sha;
	return "dsh plugin --profile web add github:" + owner + "/" + repo;
}
