import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

export interface DiscoveryShardState {
	start: string;
	end: string;
	page: number;
	status: "pending" | "done";
}

export interface PendingScanItem {
	owner: string;
	name: string;
	fullName: string;
	defaultBranch: string;
}

export interface OffloadState {
	version: 1;
	discovery: {
		shards: DiscoveryShardState[];
		githubTotal: number | null;
	};
	pendingScans: PendingScanItem[];
	completedScans: string[];
	daily: {
		date: string;
		discovered: number;
		scanned: number;
	};
}

export function utcDate(now = new Date()): string {
	return now.toISOString().slice(0, 10);
}

export function emptyOffloadState(now = new Date()): OffloadState {
	return {
		version: 1,
		discovery: { shards: [], githubTotal: null },
		pendingScans: [],
		completedScans: [],
		daily: { date: utcDate(now), discovered: 0, scanned: 0 },
	};
}

export function normalizeDailyCounters(state: OffloadState, now = new Date()): OffloadState {
	const today = utcDate(now);
	if (state.daily.date === today) return state;
	return { ...state, daily: { date: today, discovered: 0, scanned: 0 } };
}

export function remainingDailyBudget(state: OffloadState, dailyCap: number): number {
	return Math.max(0, dailyCap - state.daily.discovered - state.daily.scanned);
}

export async function loadOffloadState(path: string, now = new Date()): Promise<OffloadState> {
	try {
		const raw = await readFile(path, "utf8");
		const parsed = JSON.parse(raw) as Partial<OffloadState>;
		const base = emptyOffloadState(now);
		const state: OffloadState = {
			version: 1,
			discovery: {
				shards: Array.isArray(parsed.discovery?.shards) ? parsed.discovery.shards : [],
				githubTotal: typeof parsed.discovery?.githubTotal === "number" ? parsed.discovery.githubTotal : null,
			},
			pendingScans: Array.isArray(parsed.pendingScans) ? parsed.pendingScans : [],
			completedScans: Array.isArray(parsed.completedScans) ? parsed.completedScans.slice(-5_000) : [],
			daily: parsed.daily && typeof parsed.daily.date === "string"
				? {
					date: parsed.daily.date,
					discovered: Number(parsed.daily.discovered) || 0,
					scanned: Number(parsed.daily.scanned) || 0,
				}
				: base.daily,
		};
		return normalizeDailyCounters(state, now);
	} catch (err) {
		if ((err as NodeJS.ErrnoException).code === "ENOENT") return emptyOffloadState(now);
		throw err;
	}
}

export async function saveOffloadState(path: string, state: OffloadState): Promise<void> {
	await mkdir(dirname(path), { recursive: true }).catch(() => undefined);
	const compact: OffloadState = {
		...state,
		completedScans: state.completedScans.slice(-5_000),
	};
	await writeFile(path, JSON.stringify(compact, null, 2) + "\n", "utf8");
}

export function enqueuePendingScan(state: OffloadState, item: PendingScanItem): void {
	if (state.pendingScans.some((pending) => pending.fullName === item.fullName)) return;
	if (state.completedScans.includes(item.fullName)) return;
	state.pendingScans.push(item);
}

export function markScanCompleted(state: OffloadState, fullName: string): void {
	state.pendingScans = state.pendingScans.filter((item) => item.fullName !== fullName);
	if (!state.completedScans.includes(fullName)) state.completedScans.push(fullName);
}
