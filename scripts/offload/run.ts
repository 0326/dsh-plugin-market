import { buildScanRevision } from "../../src/worker/domain/scan";
import { GithubClient, GithubError, type GithubRepo } from "../../src/worker/github/client";
import { collectShards, GITHUB_REPOSITORY_EPOCH, TOPIC_QUERY } from "../../src/worker/github/discovery";
import { fetchSnapshot } from "../../src/worker/github/repository";
import { scanRepository } from "../../src/worker/scanner";
import { DEFAULT_BASELINE } from "../../src/worker/scanner/compatibility";
import { extractReadmeImage } from "../../src/worker/scanner/readme-image";
import { getFileContent } from "../../src/worker/scanner/snapshot";
import type { OffloadOptions } from "./args";
import { MarketIngestClient, OffloadStopError, sleep, withBackoff } from "./http";
import {
	enqueuePendingScan,
	loadOffloadState,
	markScanCompleted,
	remainingDailyBudget,
	saveOffloadState,
	type OffloadState,
	type PendingScanItem,
} from "./state";

const SEARCH_DELAY_MS = 2200;
const LOW_RATE_LIMIT_REMAINING = 8;

export interface OffloadRuntime {
	github: GithubClient;
	market?: MarketIngestClient;
	now?: () => Date;
	sleepFn?: (ms: number) => Promise<void>;
	log?: (message: string, detail?: unknown) => void;
}

export interface OffloadRunResult {
	discovered: number;
	scanned: number;
	stoppedReason: string | null;
	dryRun: boolean;
	state: OffloadState;
}

function logLine(runtime: OffloadRuntime, message: string, detail?: unknown): void {
	if (runtime.log) runtime.log(message, detail);
	else if (detail === undefined) console.log(message);
	else console.log(message, detail);
}

async function pause(runtime: OffloadRuntime, ms: number): Promise<void> {
	await (runtime.sleepFn ?? sleep)(ms);
}

async function respectGithubBudget(runtime: OffloadRuntime): Promise<void> {
	const remaining = runtime.github.lastRateLimitRemaining;
	if (remaining === undefined || remaining > LOW_RATE_LIMIT_REMAINING) return;
	const reset = runtime.github.lastRateLimitReset;
	if (!reset) throw new OffloadStopError("github rate limit nearly exhausted", true);
	const waitMs = Math.max(0, reset * 1000 - Date.now()) + 1_000;
	if (waitMs > 15 * 60_000) throw new OffloadStopError("github rate limit reset is too far away; stopping cleanly", true);
	logLine(runtime, "github rate limit low; waiting", { remaining, waitMs });
	await pause(runtime, waitMs);
}

async function githubCall<T>(runtime: OffloadRuntime, label: string, work: () => Promise<T>): Promise<T> {
	return withBackoff(label, async () => {
		await respectGithubBudget(runtime);
		try {
			return await work();
		} catch (err) {
			if (err instanceof GithubError && err.rateLimited) {
				const waitMs = ((err.retryAfterSeconds ?? 30) + 1) * 1000;
				await pause(runtime, waitMs);
				throw new OffloadStopError(err.message, true);
			}
			throw err;
		}
	}, { sleepFn: runtime.sleepFn });
}

async function persist(options: OffloadOptions, state: OffloadState): Promise<void> {
	await saveOffloadState(options.stateFile, state);
}

async function ensureDiscoveryShards(runtime: OffloadRuntime, state: OffloadState): Promise<void> {
	if (state.discovery.shards.length > 0) return;
	const windows: { start: string; end: string }[] = [];
	await collectShards(runtime.github, GITHUB_REPOSITORY_EPOCH, (runtime.now ?? (() => new Date()))().toISOString(), windows);
	state.discovery.shards = windows.map((window) => ({ start: window.start, end: window.end, page: 1, status: "pending" }));
}

async function runDiscovery(
	options: OffloadOptions,
	runtime: OffloadRuntime,
	state: OffloadState,
): Promise<number> {
	await ensureDiscoveryShards(runtime, state);
	let discovered = 0;
	const batch: GithubRepo[] = [];

	const flush = async () => {
		if (batch.length === 0) return;
		const repos = batch.splice(0, batch.length);
		if (options.dryRun) {
			logLine(runtime, "dry-run discovery batch", { count: repos.length, sample: repos.slice(0, 3).map((repo) => repo.full_name) });
			for (const repo of repos) {
				enqueuePendingScan(state, {
					owner: repo.owner.login,
					name: repo.name,
					fullName: repo.full_name,
					defaultBranch: repo.default_branch,
				});
			}
		} else {
			if (!runtime.market) throw new OffloadStopError("MARKET_BASE_URL and INTERNAL_API_SECRET are required unless --dry-run", false);
			const summary = await withBackoff("ingest discovery", () => runtime.market!.ingestDiscovery(repos, false), { sleepFn: runtime.sleepFn });
			logLine(runtime, "ingested discovery batch", summary);
			for (const item of summary.needsScan) {
				enqueuePendingScan(state, {
					owner: item.owner,
					name: item.repo,
					fullName: item.fullName,
					defaultBranch: item.defaultBranch,
				});
			}
		}
		state.daily.discovered += repos.length;
		discovered += repos.length;
		await persist(options, state);
	};

	for (const shard of state.discovery.shards) {
		if (shard.status === "done") continue;
		while (shard.page <= 10 && remainingDailyBudget(state, options.dailyCap) > 0) {
			const query = TOPIC_QUERY + " created:" + shard.start + ".." + shard.end;
			const result = await githubCall(runtime, "github search", () => runtime.github.searchRepos(query, shard.page, 100));
			await pause(runtime, Math.max(options.delayMs, SEARCH_DELAY_MS));
			const items = result.items ?? [];
			let consumedAll = true;
			for (const repo of items) {
				if (remainingDailyBudget(state, options.dailyCap) <= batch.length) {
					consumedAll = false;
					break;
				}
				batch.push(repo);
				if (batch.length >= options.batchSize) await flush();
			}
			if (!consumedAll) {
				await flush();
				await persist(options, state);
				break;
			}
			if (items.length < 100) {
				shard.status = "done";
				shard.page += 1;
				break;
			}
			shard.page += 1;
			await persist(options, state);
		}
		await persist(options, state);
		if (remainingDailyBudget(state, options.dailyCap) <= 0) break;
	}

	await flush();
	return discovered;
}

async function previewImageFor(
	runtime: OffloadRuntime,
	repo: GithubRepo,
	readme: string | undefined,
	commitSha: string,
): Promise<string | undefined> {
	try {
		const urls = await githubCall(runtime, "github open graph", () => runtime.github.getOpenGraphImageUrls([{ owner: repo.owner.login, name: repo.name }]));
		const url = urls.get(repo.full_name);
		if (url) return url;
	} catch (err) {
		logLine(runtime, "preview image lookup failed", err instanceof Error ? err.message : String(err));
	}
	return extractReadmeImage(readme, { owner: repo.owner.login, repo: repo.name, sha: commitSha }) ?? undefined;
}

async function scanOne(
	options: OffloadOptions,
	runtime: OffloadRuntime,
	item: PendingScanItem,
	revision: { scannerRevision: string; baseline: { dshVersion: string; cordisVersion: string; checkedAt: string } },
): Promise<"scanned" | "skipped"> {
	const repo = await githubCall(runtime, "github repo", () => runtime.github.getRepo(item.owner, item.name));
	const fetched = await githubCall(runtime, "github snapshot", () => fetchSnapshot(runtime.github, repo.owner.login, repo.name, repo.default_branch || item.defaultBranch || "main"));
	if (fetched.error || !fetched.snapshot) {
		if (fetched.error?.code === "GITHUB_RATE_LIMITED") throw new OffloadStopError(fetched.error.message, true);
		logLine(runtime, "scan skipped", { repo: item.fullName, error: fetched.error });
		return "skipped";
	}
	const snapshot = fetched.snapshot;
	const result = scanRepository({
		snapshot,
		maintenance: {
			archived: repo.archived,
			disabled: repo.disabled,
			lastPushAt: repo.pushed_at,
			stars: repo.stargazers_count,
			forks: repo.forks_count,
		},
		baseline: revision.baseline,
	});
	const previewImageUrl = await previewImageFor(runtime, repo, getFileContent(snapshot, "README.md"), snapshot.commitSha);
	if (options.dryRun) {
		logLine(runtime, "dry-run scan", { repo: repo.full_name, commitSha: snapshot.commitSha, verificationStatus: result.verificationStatus });
		return "scanned";
	}
	if (!runtime.market) throw new OffloadStopError("MARKET_BASE_URL and INTERNAL_API_SECRET are required unless --dry-run", false);
	const ingested = await withBackoff("ingest scan", () => runtime.market!.ingestScan({
		repository: repo,
		commitSha: snapshot.commitSha,
		scannerVersion: revision.scannerRevision,
		result,
		previewImageUrl,
		reason: "DISCOVERY",
	}), { sleepFn: runtime.sleepFn });
	logLine(runtime, "ingested scan", { repo: repo.full_name, status: ingested.status });
	return "scanned";
}

async function loadScanQueue(options: OffloadOptions, runtime: OffloadRuntime, state: OffloadState): Promise<void> {
	if (state.pendingScans.length > 0 || options.dryRun || !runtime.market) return;
	const pending = await withBackoff("pending scans", () => runtime.market!.getPending(Math.min(options.batchSize, remainingDailyBudget(state, options.dailyCap) || options.batchSize)), { sleepFn: runtime.sleepFn });
	for (const item of pending.items) {
		enqueuePendingScan(state, {
			owner: item.owner,
			name: item.name,
			fullName: item.fullName,
			defaultBranch: item.defaultBranch ?? "main",
		});
	}
}

async function runScans(
	options: OffloadOptions,
	runtime: OffloadRuntime,
	state: OffloadState,
): Promise<number> {
	await loadScanQueue(options, runtime, state);
	let revision: { scannerRevision: string; baseline: { dshVersion: string; cordisVersion: string; checkedAt: string } };
	if (runtime.market) {
		revision = await withBackoff("scanner revision", () => runtime.market!.getRevision(), { sleepFn: runtime.sleepFn });
	} else if (options.dryRun) {
		revision = { scannerRevision: buildScanRevision(DEFAULT_BASELINE), baseline: DEFAULT_BASELINE };
	} else {
		throw new OffloadStopError("MARKET_BASE_URL is required to read the current scanner revision", false);
	}

	let scanned = 0;
	const concurrency = Math.max(1, options.concurrency);
	while (state.pendingScans.length > 0 && remainingDailyBudget(state, options.dailyCap) > 0) {
		const slice = state.pendingScans.slice(0, Math.min(concurrency, remainingDailyBudget(state, options.dailyCap)));
		const outcomes = await Promise.all(slice.map(async (item) => {
			try {
				const outcome = await scanOne(options, runtime, item, revision);
				return { item, outcome, error: null as unknown };
			} catch (error) {
				return { item, outcome: null, error };
			}
		}));
		let firstError: unknown;
		for (const { item, outcome, error } of outcomes) {
			if (error) {
				firstError ??= error;
				continue;
			}
			markScanCompleted(state, item.fullName);
			if (outcome === "scanned") {
				state.daily.scanned++;
				scanned++;
			}
		}
		if (firstError) throw firstError;
		await persist(options, state);
		if (state.pendingScans.length > 0) await pause(runtime, options.delayMs);
	}
	return scanned;
}

export async function runOffload(options: OffloadOptions, runtime: OffloadRuntime): Promise<OffloadRunResult> {
	const now = runtime.now ?? (() => new Date());
	const state = await loadOffloadState(options.stateFile, now());
	let discovered = 0;
	let scanned = 0;
	let stoppedReason: string | null = null;

	try {
		if (remainingDailyBudget(state, options.dailyCap) <= 0) {
			stoppedReason = "daily_cap_reached";
		} else {
			if (options.mode === "discovery" || options.mode === "both") {
				discovered = await runDiscovery(options, runtime, state);
			}
			if ((options.mode === "scan" || options.mode === "both") && remainingDailyBudget(state, options.dailyCap) > 0) {
				scanned = await runScans(options, runtime, state);
			}
			if (remainingDailyBudget(state, options.dailyCap) <= 0) stoppedReason = "daily_cap_reached";
		}
	} catch (err) {
		stoppedReason = err instanceof Error ? err.message : String(err);
		logLine(runtime, "offload stopped early", stoppedReason);
	} finally {
		await persist(options, state);
	}

	return { discovered, scanned, stoppedReason, dryRun: options.dryRun, state };
}
