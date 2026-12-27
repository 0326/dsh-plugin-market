import { Hono } from "hono";
import { maybeAutoFeatureScan } from "../curation/featured";
import {
	completeScan,
	createScan,
	getBaseline,
	getCompletedScan,
	getLatestCompletedScan,
	getRepositoryByGithubId,
	getRepositoryById,
	getRepositoryScanState,
	listRepositoriesNeedingScan,
	updateRepositoryPreviewImage,
	updateRepositorySha,
	upsertRepository,
} from "../db/repository";
import {
	COMPATIBILITY_STATUS,
	MAINTENANCE_STATUS,
	RISK_LEVEL,
	SECURITY_STATUS,
	VERIFICATION_STATUS,
} from "../domain/plugin";
import { FINDING_CATEGORY, SEVERITY, type Finding } from "../domain/finding";
import { buildScanRevision, SCANNER_VERSION, type ScanReason } from "../domain/scan";
import type { Env } from "../env";
import type { GithubRepo } from "../github/client";
import type { ScanResult } from "../scanner";
import { DEFAULT_BASELINE } from "../scanner/compatibility";

export const INGEST_DISCOVERY_MAX_BATCH = 50;
export const INGEST_SCAN_MAX_FINDINGS = 200;
const DISCOVERY_BODY_LIMIT = 256_000;
const SCAN_BODY_LIMIT = 512_000;
const SCAN_REASONS: ScanReason[] = ["DISCOVERY", "COMMIT_CHANGED", "MANUAL", "SCANNER_UPGRADE", "PRIORITY_RECHECK"];

export const ingest = new Hono<{ Bindings: Env }>();

interface DiscoveryIngestBody {
	repositories?: unknown;
	enqueue?: unknown;
}

interface ScanIngestBody {
	repository?: unknown;
	commitSha?: unknown;
	scannerVersion?: unknown;
	result?: unknown;
	previewImageUrl?: unknown;
	reason?: unknown;
	force?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string | null {
	return typeof value === "string" && value.trim() ? value : null;
}

function asFiniteNumber(value: unknown): number | null {
	return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function parseGithubRepo(value: unknown): GithubRepo | null {
	if (!isRecord(value)) return null;
	const owner = isRecord(value.owner) ? asString(value.owner.login) : null;
	const id = asFiniteNumber(value.id);
	const name = asString(value.name);
	const fullName = asString(value.full_name);
	const htmlUrl = asString(value.html_url);
	const defaultBranch = asString(value.default_branch) ?? "main";
	const stars = asFiniteNumber(value.stargazers_count);
	const forks = asFiniteNumber(value.forks_count);
	const createdAt = asString(value.created_at);
	const updatedAt = asString(value.updated_at);
	const pushedAt = asString(value.pushed_at);
	if (id === null || !owner || !name || !fullName || !htmlUrl || stars === null || forks === null || !createdAt || !updatedAt || !pushedAt) {
		return null;
	}
	const license = isRecord(value.license) ? { spdx_id: typeof value.license.spdx_id === "string" ? value.license.spdx_id : null } : null;
	return {
		id,
		owner: { login: owner },
		name,
		full_name: fullName,
		html_url: htmlUrl,
		description: typeof value.description === "string" ? value.description : null,
		default_branch: defaultBranch,
		stargazers_count: stars,
		forks_count: forks,
		license,
		archived: value.archived === true,
		disabled: value.disabled === true,
		created_at: createdAt,
		updated_at: updatedAt,
		pushed_at: pushedAt,
	};
}

function parseFinding(value: unknown): Finding | null {
	if (!isRecord(value)) return null;
	const category = typeof value.category === "string" && (FINDING_CATEGORY as readonly string[]).includes(value.category) ? (value.category as Finding["category"]) : null;
	const severity = typeof value.severity === "string" && (SEVERITY as readonly string[]).includes(value.severity) ? (value.severity as Finding["severity"]) : null;
	const code = asString(value.code);
	const title = asString(value.title);
	if (!category || !severity || !code || !title) return null;
	return {
		category,
		code,
		severity,
		title,
		detail: typeof value.detail === "string" ? value.detail : undefined,
		filePath: typeof value.filePath === "string" ? value.filePath : undefined,
		evidence: isRecord(value.evidence) ? value.evidence : undefined,
	};
}

export function parseScanResult(value: unknown, commitSha: string): ScanResult | null {
	if (!isRecord(value)) return null;
	if (value.commitSha !== commitSha) return null;
	const verificationStatus = typeof value.verificationStatus === "string" && (VERIFICATION_STATUS as readonly string[]).includes(value.verificationStatus)
		? (value.verificationStatus as ScanResult["verificationStatus"])
		: null;
	const compatibilityStatus = typeof value.compatibilityStatus === "string" && (COMPATIBILITY_STATUS as readonly string[]).includes(value.compatibilityStatus)
		? (value.compatibilityStatus as ScanResult["compatibilityStatus"])
		: null;
	const securityStatus = typeof value.securityStatus === "string" && (SECURITY_STATUS as readonly string[]).includes(value.securityStatus)
		? (value.securityStatus as ScanResult["securityStatus"])
		: null;
	const maintenanceStatus = typeof value.maintenanceStatus === "string" && (MAINTENANCE_STATUS as readonly string[]).includes(value.maintenanceStatus)
		? (value.maintenanceStatus as ScanResult["maintenanceStatus"])
		: null;
	const riskLevel = typeof value.riskLevel === "string" && (RISK_LEVEL as readonly string[]).includes(value.riskLevel)
		? (value.riskLevel as ScanResult["riskLevel"])
		: null;
	if (!verificationStatus || !compatibilityStatus || !securityStatus || !maintenanceStatus || !riskLevel) return null;
	if (!Array.isArray(value.findings) || value.findings.length > INGEST_SCAN_MAX_FINDINGS) return null;
	const findings: Finding[] = [];
	for (const item of value.findings) {
		const finding = parseFinding(item);
		if (!finding) return null;
		findings.push(finding);
	}
	if (!isRecord(value.metadata)) return null;
	const metadata = value.metadata as unknown as ScanResult["metadata"];
	if (!Array.isArray(metadata.capabilities) || !Array.isArray(metadata.pluginTypes) || !Array.isArray(metadata.installScripts) || !isRecord(metadata.dshDependencyRanges)) {
		return null;
	}
	return {
		scannerVersion: typeof value.scannerVersion === "string" ? value.scannerVersion : SCANNER_VERSION,
		commitSha,
		verificationStatus,
		compatibilityStatus,
		securityStatus,
		maintenanceStatus,
		riskLevel,
		findings,
		metadata: {
			...metadata,
			dshDependencyRanges: metadata.dshDependencyRanges as Record<string, string>,
			installScripts: metadata.installScripts.filter((item): item is string => typeof item === "string"),
			capabilities: metadata.capabilities.filter((item): item is ScanResult["metadata"]["capabilities"][number] => typeof item === "string") as ScanResult["metadata"]["capabilities"],
			pluginTypes: metadata.pluginTypes.filter((item): item is ScanResult["metadata"]["pluginTypes"][number] => typeof item === "string") as ScanResult["metadata"]["pluginTypes"],
		},
	};
}

async function currentRevision(db: D1Database): Promise<{ baseline: typeof DEFAULT_BASELINE; scannerRevision: string }> {
	const baseline = (await getBaseline(db)) ?? DEFAULT_BASELINE;
	return { baseline, scannerRevision: buildScanRevision(baseline) };
}

function needsScan(opts: {
	inserted: boolean;
	pushedAtChanged: boolean;
	shaChanged: boolean;
	scannerRevision: string;
	state: Awaited<ReturnType<typeof getRepositoryScanState>>;
}): boolean {
	if (opts.inserted || opts.pushedAtChanged || opts.shaChanged) return true;
	if (!opts.state) return true;
	if (opts.state.latestScanStatus !== "completed") return true;
	if (opts.state.latestScannerVersion !== opts.scannerRevision) return true;
	if (!opts.state.defaultBranchSha) return true;
	return false;
}

async function readJsonBody(c: { req: { text: () => Promise<string>; header: (name: string) => string | undefined } }, limit: number): Promise<{ ok: true; value: unknown } | { ok: false; status: 400 | 413; error: string }> {
	const contentLength = Number(c.req.header("content-length") ?? 0);
	if (contentLength > limit) return { ok: false, status: 413, error: "request_too_large" };
	const raw = await c.req.text();
	if (raw.length > limit) return { ok: false, status: 413, error: "request_too_large" };
	try {
		return { ok: true, value: JSON.parse(raw) as unknown };
	} catch {
		return { ok: false, status: 400, error: "invalid_json" };
	}
}

ingest.get("/revision", async (c) => {
	const { baseline, scannerRevision } = await currentRevision(c.env.DB);
	return c.json({ scannerVersion: SCANNER_VERSION, scannerRevision, baseline });
});

ingest.get("/pending", async (c) => {
	const requested = Number(c.req.query("limit") ?? 25);
	const limit = Number.isFinite(requested) ? requested : 25;
	const { scannerRevision } = await currentRevision(c.env.DB);
	const items = await listRepositoriesNeedingScan(c.env.DB, scannerRevision, limit);
	return c.json({ scannerRevision, items, limit: Math.min(50, Math.max(1, Math.floor(limit) || 25)) });
});

ingest.post("/discovery", async (c) => {
	const parsedBody = await readJsonBody(c, DISCOVERY_BODY_LIMIT);
	if (!parsedBody.ok) return c.json({ error: parsedBody.error }, parsedBody.status);
	if (!isRecord(parsedBody.value)) return c.json({ error: "invalid_payload" }, 400);
	const body = parsedBody.value as DiscoveryIngestBody;
	if (!Array.isArray(body.repositories)) return c.json({ error: "invalid_payload" }, 400);
	if (body.repositories.length === 0) return c.json({ error: "empty_batch" }, 400);
	if (body.repositories.length > INGEST_DISCOVERY_MAX_BATCH) {
		return c.json({ error: "batch_too_large", maxBatchSize: INGEST_DISCOVERY_MAX_BATCH }, 400);
	}

	const enqueue = body.enqueue === true;
	const { scannerRevision } = await currentRevision(c.env.DB);
	const repos: Array<{ repo: GithubRepo; defaultBranchSha: string | null }> = [];
	for (const item of body.repositories) {
		const repo = parseGithubRepo(item);
		if (!repo) return c.json({ error: "invalid_repository" }, 400);
		repos.push({
			repo,
			defaultBranchSha: isRecord(item) ? asString(item.default_branch_sha) : null,
		});
	}

	let inserted = 0;
	let pushedAtChanged = 0;
	let shaChanged = 0;
	let unchanged = 0;
	let nameConflicts = 0;
	const needsScanRepos: Array<{ id: number; owner: string; repo: string; fullName: string; defaultBranch: string }> = [];
	const jobs: Array<{ repositoryId: number; owner: string; repo: string; reason: ScanReason }> = [];

	for (const item of repos) {
		const repo = item.repo;
		const before = await getRepositoryByGithubId(c.env.DB, repo.id);
		try {
			const result = await upsertRepository(c.env.DB, repo);
			if (result.inserted) inserted++;
			else if (result.changed) pushedAtChanged++;
			else unchanged++;

			const shaDidChange = Boolean(item.defaultBranchSha && before?.default_branch_sha && before.default_branch_sha !== item.defaultBranchSha);
			if (shaDidChange) shaChanged++;

			const state = await getRepositoryScanState(c.env.DB, result.id);
			if (needsScan({
				inserted: result.inserted,
				pushedAtChanged: result.changed && !result.inserted,
				shaChanged: shaDidChange,
				scannerRevision,
				state,
			})) {
				needsScanRepos.push({
					id: result.id,
					owner: repo.owner.login,
					repo: repo.name,
					fullName: repo.full_name,
					defaultBranch: repo.default_branch,
				});
				if (enqueue) {
					jobs.push({
						repositoryId: result.id,
						owner: repo.owner.login,
						repo: repo.name,
						reason: result.inserted ? "DISCOVERY" : "COMMIT_CHANGED",
					});
				}
			}
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			if (!message.includes("UNIQUE constraint failed: repositories.full_name")) throw err;
			const owner = await c.env.DB.prepare("SELECT github_id FROM repositories WHERE full_name = ?")
				.bind(repo.full_name).first<{ github_id: number }>();
			if (!owner || owner.github_id === repo.id) throw err;
			nameConflicts++;
			console.warn("ingest discovery repository name conflict", repo.full_name, owner.github_id, repo.id);
		}
	}

	if (enqueue && jobs.length > 0) {
		await c.env.SCAN_QUEUE.sendBatch(jobs.map((job) => ({ body: job })));
	}

	return c.json({
		accepted: repos.length,
		inserted,
		pushedAtChanged,
		shaChanged,
		unchanged,
		nameConflicts,
		enqueued: enqueue ? jobs.length : 0,
		needsScan: needsScanRepos,
		scannerRevision,
	});
});

ingest.post("/scan", async (c) => {
	const parsedBody = await readJsonBody(c, SCAN_BODY_LIMIT);
	if (!parsedBody.ok) return c.json({ error: parsedBody.error }, parsedBody.status);
	if (!isRecord(parsedBody.value)) return c.json({ error: "invalid_payload" }, 400);
	const body = parsedBody.value as ScanIngestBody;
	const repository = parseGithubRepo(body.repository);
	const commitSha = asString(body.commitSha);
	const scannerVersion = asString(body.scannerVersion);
	if (!repository || !commitSha || !scannerVersion) return c.json({ error: "invalid_payload" }, 400);
	if (!/^[0-9a-f]{7,64}$/i.test(commitSha)) return c.json({ error: "invalid_commit_sha" }, 400);

	const { scannerRevision } = await currentRevision(c.env.DB);
	if (scannerVersion !== scannerRevision) {
		return c.json({ error: "scanner_revision_mismatch", expected: scannerRevision, received: scannerVersion }, 409);
	}

	const result = parseScanResult(body.result, commitSha);
	if (!result) return c.json({ error: "invalid_scan_result" }, 400);

	const reason: ScanReason = typeof body.reason === "string" && SCAN_REASONS.includes(body.reason as ScanReason)
		? (body.reason as ScanReason)
		: "DISCOVERY";
	const force = body.force === true;
	const previewImageUrl = typeof body.previewImageUrl === "string" && /^https:\/\//i.test(body.previewImageUrl) ? body.previewImageUrl : null;

	const existing = await getRepositoryByGithubId(c.env.DB, repository.id);
	if (existing && !force) {
		const latest = await getLatestCompletedScan(c.env.DB, existing.id);
		if (latest && latest.commitSha !== commitSha) {
			const storedPush = existing.github_pushed_at;
			const incomingPush = repository.pushed_at;
			const incomingLooksOlder = Boolean(storedPush && incomingPush && incomingPush < storedPush);
			const incomingIsNotCurrentSha = Boolean(existing.default_branch_sha && existing.default_branch_sha !== commitSha && latest.commitSha === existing.default_branch_sha);
			const incomingNotNewer = !incomingPush || !storedPush || incomingPush <= storedPush;
			if (incomingLooksOlder || (incomingIsNotCurrentSha && incomingNotNewer)) {
				return c.json({
					error: "stale_commit",
					currentSha: existing.default_branch_sha,
					latestCommitSha: latest.commitSha,
					receivedSha: commitSha,
				}, 409);
			}
		}
	}

	const upserted = await upsertRepository(c.env.DB, repository);
	const duplicate = await getCompletedScan(c.env.DB, upserted.id, commitSha, scannerRevision);
	if (duplicate) {
		return c.json({ status: "duplicate", repositoryId: upserted.id, scanId: duplicate.id, commitSha, scannerVersion: scannerRevision });
	}

	const scan = await createScan(c.env.DB, upserted.id, commitSha, scannerRevision);
	if (!scan.created) {
		return c.json({ status: "duplicate", repositoryId: upserted.id, scanId: scan.id, commitSha, scannerVersion: scannerRevision });
	}

	await completeScan(c.env.DB, scan.id, result);
	await updateRepositorySha(c.env.DB, upserted.id, commitSha);
	const stored = await getRepositoryById(c.env.DB, upserted.id);
	if (stored && previewImageUrl && !stored.preview_image_url) {
		await updateRepositoryPreviewImage(c.env.DB, stored.full_name, previewImageUrl);
	}
	if (stored) await maybeAutoFeatureScan(c.env, stored, result);

	return c.json({
		status: "completed",
		repositoryId: upserted.id,
		scanId: scan.id,
		commitSha,
		scannerVersion: scannerRevision,
		reason,
	});
});
