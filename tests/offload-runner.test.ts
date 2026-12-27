import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { parseOffloadArgs } from "../scripts/offload/args";
import { MarketIngestClient } from "../scripts/offload/http";
import { runOffload } from "../scripts/offload/run";
import { loadOffloadState, saveOffloadState } from "../scripts/offload/state";
import type { GithubRepo } from "../src/worker/github/client";

function makeRepo(id: number): GithubRepo {
	return {
		id,
		owner: { login: "acme" },
		name: "plugin-" + id,
		full_name: "acme/plugin-" + id,
		html_url: "https://github.com/acme/plugin-" + id,
		description: null,
		default_branch: "main",
		stargazers_count: 1,
		forks_count: 0,
		license: null,
		archived: false,
		disabled: false,
		created_at: "2026-01-01T00:00:00.000Z",
		updated_at: "2026-01-01T00:00:00.000Z",
		pushed_at: "2026-01-01T00:00:00.000Z",
	};
}

async function tempStateFile(): Promise<string> {
	const dir = await mkdtemp(join(tmpdir(), "offload-"));
	return join(dir, "state.json");
}

describe("offload runner args", () => {
	it("uses conservative defaults and clamps unsafe values", () => {
		expect(parseOffloadArgs([])).toMatchObject({
			mode: "both",
			batchSize: 25,
			dailyCap: 200,
			delayMs: 1500,
			concurrency: 1,
			dryRun: false,
		});
		expect(parseOffloadArgs(["--batch-size", "999", "--concurrency", "9", "--daily-cap", "9000"])).toMatchObject({
			batchSize: 50,
			concurrency: 2,
			dailyCap: 500,
		});
	});
});

describe("offload runner execution", () => {
	it("ingests discovery in batches and persists checkpoints", async () => {
		const stateFile = await tempStateFile();
		await saveOffloadState(stateFile, {
			version: 1,
			discovery: { shards: [{ start: "2026-01-01T00:00:00.000Z", end: "2026-01-02T00:00:00.000Z", page: 1, status: "pending" }], githubTotal: 3 },
			pendingScans: [],
			completedScans: [],
			daily: { date: "2026-12-27", discovered: 0, scanned: 0 },
		});

		const ingestDiscovery = vi.fn(async (repositories: unknown[]) => ({
			accepted: repositories.length,
			inserted: repositories.length,
			pushedAtChanged: 0,
			shaChanged: 0,
			needsScan: (repositories as GithubRepo[]).map((repo) => ({
				owner: repo.owner.login,
				repo: repo.name,
				fullName: repo.full_name,
				defaultBranch: repo.default_branch,
			})),
		}));
		const github = {
			searchRepos: vi.fn(async () => ({ total_count: 3, incomplete_results: false, items: [makeRepo(1), makeRepo(2), makeRepo(3)] })),
			lastRateLimitRemaining: 100,
		};

		const result = await runOffload(
			{ mode: "discovery", batchSize: 2, dailyCap: 200, delayMs: 0, concurrency: 1, stateFile, dryRun: false, help: false },
			{
				github: github as never,
				market: { ingestDiscovery } as unknown as MarketIngestClient,
				now: () => new Date("2026-12-27T00:00:00.000Z"),
				sleepFn: async () => {},
				log: () => {},
			},
		);

		expect(ingestDiscovery).toHaveBeenCalledTimes(2);
		expect(ingestDiscovery.mock.calls[0][0]).toHaveLength(2);
		expect(ingestDiscovery.mock.calls[1][0]).toHaveLength(1);
		expect(result.discovered).toBe(3);
		const saved = JSON.parse(await readFile(stateFile, "utf8")) as { pendingScans: unknown[]; discovery: { shards: Array<{ status: string }> } };
		expect(saved.pendingScans).toHaveLength(3);
		expect(saved.discovery.shards[0].status).toBe("done");
	});

	it("stops at the daily cap and keeps remaining shard progress", async () => {
		const stateFile = await tempStateFile();
		await saveOffloadState(stateFile, {
			version: 1,
			discovery: { shards: [{ start: "2026-01-01T00:00:00.000Z", end: "2026-01-02T00:00:00.000Z", page: 1, status: "pending" }], githubTotal: 5 },
			pendingScans: [],
			completedScans: [],
			daily: { date: "2026-12-27", discovered: 0, scanned: 0 },
		});
		const ingestDiscovery = vi.fn(async (repositories: unknown[]) => ({
			accepted: repositories.length,
			inserted: repositories.length,
			pushedAtChanged: 0,
			shaChanged: 0,
			needsScan: [],
		}));
		const github = {
			searchRepos: vi.fn(async () => ({
				total_count: 5,
				incomplete_results: false,
				items: [makeRepo(1), makeRepo(2), makeRepo(3), makeRepo(4), makeRepo(5)],
			})),
			lastRateLimitRemaining: 50,
		};

		const result = await runOffload(
			{ mode: "discovery", batchSize: 25, dailyCap: 2, delayMs: 0, concurrency: 1, stateFile, dryRun: false, help: false },
			{
				github: github as never,
				market: { ingestDiscovery } as unknown as MarketIngestClient,
				now: () => new Date("2026-12-27T08:00:00.000Z"),
				sleepFn: async () => {},
				log: () => {},
			},
		);

		expect(result.discovered).toBe(2);
		expect(result.stoppedReason).toBe("daily_cap_reached");
		expect(ingestDiscovery).toHaveBeenCalledTimes(1);
		expect((ingestDiscovery.mock.calls[0][0] as unknown[]).length).toBe(2);
		const saved = await loadOffloadState(stateFile, new Date("2026-12-27T08:00:00.000Z"));
		expect(saved.daily.discovered).toBe(2);
		expect(saved.discovery.shards[0].status).toBe("pending");
		expect(saved.discovery.shards[0].page).toBe(1);
	});

	it("does not write to production in dry-run mode", async () => {
		const stateFile = await tempStateFile();
		await saveOffloadState(stateFile, {
			version: 1,
			discovery: { shards: [{ start: "2026-01-01T00:00:00.000Z", end: "2026-01-02T00:00:00.000Z", page: 1, status: "pending" }], githubTotal: 1 },
			pendingScans: [],
			completedScans: [],
			daily: { date: "2026-12-27", discovered: 0, scanned: 0 },
		});
		const ingestDiscovery = vi.fn();
		const ingestScan = vi.fn();
		const github = {
			searchRepos: vi.fn(async () => ({ total_count: 1, incomplete_results: false, items: [makeRepo(1)] })),
			getRepo: vi.fn(async () => makeRepo(1)),
			getBranchSha: vi.fn(async () => "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"),
			getTree: vi.fn(async () => [{ path: "package.json", type: "blob" }]),
			getFile: vi.fn(async () => JSON.stringify({ name: "plugin-1", version: "1.0.0" })),
			getOpenGraphImageUrls: vi.fn(async () => new Map()),
			lastRateLimitRemaining: 80,
		};

		const result = await runOffload(
			{ mode: "both", batchSize: 25, dailyCap: 10, delayMs: 0, concurrency: 1, stateFile, dryRun: true, help: false },
			{
				github: github as never,
				market: {
					ingestDiscovery,
					ingestScan,
					getRevision: vi.fn(async () => ({
						scannerVersion: "0.4.1",
						scannerRevision: "0.4.1+dsh.0.1.0-rc.7.cordis.4.0.1",
						baseline: { dshVersion: "0.1.0-rc.7", cordisVersion: "4.0.1", checkedAt: "2026-08-19T00:00:00.000Z" },
					})),
					getPending: vi.fn(),
				} as unknown as MarketIngestClient,
				now: () => new Date("2026-12-27T00:00:00.000Z"),
				sleepFn: async () => {},
				log: () => {},
			},
		);

		expect(result.stoppedReason).toBeNull();
		expect(result.dryRun).toBe(true);
		expect(result.discovered).toBe(1);
		expect(result.scanned).toBe(1);
		expect(ingestDiscovery).not.toHaveBeenCalled();
		expect(ingestScan).not.toHaveBeenCalled();
		const saved = await loadOffloadState(stateFile, new Date("2026-12-27T00:00:00.000Z"));
		expect(saved.completedScans).toContain("acme/plugin-1");
	});
});
