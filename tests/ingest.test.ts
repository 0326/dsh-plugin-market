import { beforeEach, describe, expect, it, vi } from "vitest";

// Node's WebCrypto SubtleCrypto does not implement the Workers timingSafeEqual helper.
if (typeof crypto.subtle.timingSafeEqual !== "function") {
	Object.defineProperty(crypto.subtle, "timingSafeEqual", {
		value(a: ArrayBuffer, b: ArrayBuffer) {
			const left = new Uint8Array(a);
			const right = new Uint8Array(b);
			if (left.byteLength !== right.byteLength) return false;
			let diff = 0;
			for (let i = 0; i < left.byteLength; i++) diff |= left[i] ^ right[i];
			return diff === 0;
		},
	});
}
import { buildScanRevision, SCANNER_VERSION } from "../src/worker/domain/scan";
import { DEFAULT_BASELINE } from "../src/worker/scanner/compatibility";
import type { ScanResult } from "../src/worker/scanner";

vi.mock("../src/worker/db/repository", () => ({
	upsertRepository: vi.fn(),
	getRepositoryByGithubId: vi.fn(),
	getRepositoryById: vi.fn(),
	getRepositoryScanState: vi.fn(),
	getCompletedScan: vi.fn(),
	getLatestCompletedScan: vi.fn(),
	listRepositoriesNeedingScan: vi.fn(),
	createScan: vi.fn(),
	completeScan: vi.fn(),
	updateRepositorySha: vi.fn(),
	updateRepositoryPreviewImage: vi.fn(),
	getBaseline: vi.fn(),
	getRepositoryByFullName: vi.fn(),
	setFeatured: vi.fn(),
}));

vi.mock("../src/worker/curation/featured", () => ({
	maybeAutoFeatureScan: vi.fn(async () => false),
	recomputeFeatured: vi.fn(async () => ({ promoted: 0 })),
}));

vi.mock("../src/worker/github/discovery", () => ({
	runDiscovery: vi.fn(),
}));

vi.mock("../src/worker/npm/baseline", () => ({
	syncBaseline: vi.fn(),
}));

vi.mock("../src/worker/queue/scan", () => ({
	processScanJob: vi.fn(),
	startRescanSweep: vi.fn(),
	TransientScanError: class TransientScanError extends Error {},
}));

import { internal } from "../src/worker/api/internal";
import {
	completeScan,
	createScan,
	getBaseline,
	getCompletedScan,
	getLatestCompletedScan,
	getRepositoryByGithubId,
	getRepositoryById,
	getRepositoryScanState,
	updateRepositorySha,
	upsertRepository,
} from "../src/worker/db/repository";
import { maybeAutoFeatureScan } from "../src/worker/curation/featured";

const SECRET = "test-internal-secret";
const REVISION = buildScanRevision(DEFAULT_BASELINE);

function repo(id: number) {
	return {
		id,
		owner: { login: "acme" },
		name: "plugin-" + id,
		full_name: "acme/plugin-" + id,
		html_url: "https://github.com/acme/plugin-" + id,
		description: "demo",
		default_branch: "main",
		stargazers_count: 3,
		forks_count: 1,
		license: { spdx_id: "MIT" },
		archived: false,
		disabled: false,
		created_at: "2026-01-01T00:00:00.000Z",
		updated_at: "2026-01-02T00:00:00.000Z",
		pushed_at: "2026-01-02T00:00:00.000Z",
	};
}

function scanResult(commitSha: string): ScanResult {
	return {
		scannerVersion: SCANNER_VERSION,
		commitSha,
		verificationStatus: "FORMAT_VERIFIED",
		compatibilityStatus: "COMPATIBLE",
		securityStatus: "PASSED",
		maintenanceStatus: "ACTIVE",
		riskLevel: "LOW",
		findings: [],
		metadata: {
			dshDependencyRanges: {},
			installScripts: [],
			capabilities: [],
			pluginTypes: ["BUNDLE"],
		},
	};
}

function env() {
	return {
		INTERNAL_API_SECRET: SECRET,
		AUTO_FEATURE_MIN_STARS: "100",
		DB: {
			prepare: vi.fn(() => ({
				bind: vi.fn(() => ({
					first: vi.fn(async () => null),
				})),
			})),
		},
		SCAN_QUEUE: { sendBatch: vi.fn(async () => {}) },
	};
}

async function request(path: string, init: RequestInit = {}, secret: string | null = SECRET) {
	const headers = new Headers(init.headers);
	if (secret !== null) headers.set("x-internal-secret", secret);
	if (init.body && !headers.has("content-type")) headers.set("content-type", "application/json");
	return internal.request(path, { ...init, headers }, env() as never);
}

describe("internal ingest auth", () => {
	it("rejects missing and invalid secrets on ingest routes", async () => {
		const missing = await request("/ingest/discovery", { method: "POST", body: JSON.stringify({ repositories: [repo(1)] }) }, null);
		const invalid = await request("/ingest/scan", { method: "POST", body: JSON.stringify({}) }, "wrong-secret");
		const pending = await request("/ingest/pending", { method: "GET" }, "wrong-secret");

		expect(missing.status).toBe(401);
		expect(invalid.status).toBe(401);
		expect(pending.status).toBe(401);
		expect(await missing.json()).toEqual({ error: "unauthorized" });
	});
});

describe("POST /ingest/discovery", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(getBaseline).mockResolvedValue(DEFAULT_BASELINE);
		vi.mocked(getRepositoryByGithubId).mockResolvedValue(null);
		vi.mocked(upsertRepository).mockImplementation(async (_db, item) => ({ id: item.id, changed: true, inserted: true }));
		vi.mocked(getRepositoryScanState).mockResolvedValue({
			defaultBranchSha: null,
			githubPushedAt: "2026-01-02T00:00:00.000Z",
			latestCommitSha: null,
			latestScannerVersion: null,
			latestScanStatus: null,
			latestScanCompletedAt: null,
		});
	});

	it("rejects oversized discovery batches", async () => {
		const repositories = Array.from({ length: 51 }, (_, index) => repo(index + 1));
		const response = await request("/ingest/discovery", { method: "POST", body: JSON.stringify({ repositories }) });
		expect(response.status).toBe(400);
		expect(await response.json()).toMatchObject({ error: "batch_too_large", maxBatchSize: 50 });
		expect(upsertRepository).not.toHaveBeenCalled();
	});

	it("upserts a bounded batch without enqueueing scans by default", async () => {
		const response = await request("/ingest/discovery", {
			method: "POST",
			body: JSON.stringify({ repositories: [repo(1), repo(2)] }),
		});
		const body = await response.json() as { inserted: number; enqueued: number; needsScan: unknown[] };

		expect(response.status).toBe(200);
		expect(body.inserted).toBe(2);
		expect(body.enqueued).toBe(0);
		expect(body.needsScan).toHaveLength(2);
		expect(upsertRepository).toHaveBeenCalledTimes(2);
	});
});

describe("POST /ingest/scan", () => {
	const commitSha = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";

	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(getBaseline).mockResolvedValue(DEFAULT_BASELINE);
		vi.mocked(getRepositoryByGithubId).mockResolvedValue(null);
		vi.mocked(upsertRepository).mockResolvedValue({ id: 11, changed: true, inserted: true });
		vi.mocked(getCompletedScan).mockResolvedValue(null);
		vi.mocked(getLatestCompletedScan).mockResolvedValue(null);
		vi.mocked(createScan).mockResolvedValue({ id: 77, created: true });
		vi.mocked(completeScan).mockResolvedValue();
		vi.mocked(updateRepositorySha).mockResolvedValue();
		vi.mocked(getRepositoryById).mockResolvedValue({
			id: 11,
			owner: "acme",
			name: "plugin-1",
			full_name: "acme/plugin-1",
			html_url: "https://github.com/acme/plugin-1",
			description: "demo",
			default_branch: "main",
			default_branch_sha: null,
			stars: 3,
			forks: 1,
			license_spdx: "MIT",
			archived: 0,
			github_created_at: "2026-01-01T00:00:00.000Z",
			github_updated_at: "2026-01-02T00:00:00.000Z",
			github_pushed_at: "2026-01-02T00:00:00.000Z",
			preview_image_url: null,
			discovered_at: "2026-01-03T00:00:00.000Z",
			last_checked_at: "2026-01-03T00:00:00.000Z",
		});
	});

	it("writes a completed scan through the existing Worker persistence path", async () => {
		const response = await request("/ingest/scan", {
			method: "POST",
			body: JSON.stringify({
				repository: repo(1),
				commitSha,
				scannerVersion: REVISION,
				result: scanResult(commitSha),
			}),
		});
		const body = await response.json() as { status: string; scanId: number };

		expect(response.status).toBe(200);
		expect(body).toMatchObject({ status: "completed", scanId: 77, scannerVersion: REVISION });
		expect(createScan).toHaveBeenCalledWith(expect.anything(), 11, commitSha, REVISION);
		expect(completeScan).toHaveBeenCalledTimes(1);
		expect(updateRepositorySha).toHaveBeenCalledWith(expect.anything(), 11, commitSha);
		expect(maybeAutoFeatureScan).toHaveBeenCalledTimes(1);
	});

	it("returns duplicate without rewriting an existing scan", async () => {
		vi.mocked(getCompletedScan).mockResolvedValue({
			id: 55,
			commitSha,
			scannerVersion: REVISION,
			status: "completed",
			completedAt: "2026-01-03T00:00:00.000Z",
		});

		const response = await request("/ingest/scan", {
			method: "POST",
			body: JSON.stringify({
				repository: repo(1),
				commitSha,
				scannerVersion: REVISION,
				result: scanResult(commitSha),
			}),
		});

		expect(response.status).toBe(200);
		expect(await response.json()).toMatchObject({ status: "duplicate", scanId: 55 });
		expect(createScan).not.toHaveBeenCalled();
		expect(completeScan).not.toHaveBeenCalled();
	});

	it("rejects a mismatched scanner revision", async () => {
		const response = await request("/ingest/scan", {
			method: "POST",
			body: JSON.stringify({
				repository: repo(1),
				commitSha,
				scannerVersion: "0.0.1+dsh.old.cordis.old",
				result: scanResult(commitSha),
			}),
		});

		expect(response.status).toBe(409);
		expect(await response.json()).toMatchObject({ error: "scanner_revision_mismatch", expected: REVISION });
		expect(upsertRepository).not.toHaveBeenCalled();
	});

	it("rejects a stale commit when a newer scanned SHA is already current", async () => {
		vi.mocked(getRepositoryByGithubId).mockResolvedValue({
			id: 11,
			owner: "acme",
			name: "plugin-1",
			full_name: "acme/plugin-1",
			html_url: "https://github.com/acme/plugin-1",
			description: "demo",
			default_branch: "main",
			default_branch_sha: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
			stars: 3,
			forks: 1,
			license_spdx: "MIT",
			archived: 0,
			github_created_at: "2026-01-01T00:00:00.000Z",
			github_updated_at: "2026-01-04T00:00:00.000Z",
			github_pushed_at: "2026-01-04T00:00:00.000Z",
			preview_image_url: null,
			discovered_at: "2026-01-03T00:00:00.000Z",
			last_checked_at: "2026-01-04T00:00:00.000Z",
		});
		vi.mocked(getLatestCompletedScan).mockResolvedValue({
			id: 90,
			commitSha: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
			scannerVersion: REVISION,
			status: "completed",
			completedAt: "2026-01-04T00:00:00.000Z",
		});

		const response = await request("/ingest/scan", {
			method: "POST",
			body: JSON.stringify({
				repository: repo(1),
				commitSha,
				scannerVersion: REVISION,
				result: scanResult(commitSha),
			}),
		});

		expect(response.status).toBe(409);
		expect(await response.json()).toMatchObject({ error: "stale_commit", receivedSha: commitSha });
		expect(completeScan).not.toHaveBeenCalled();
	});
});
