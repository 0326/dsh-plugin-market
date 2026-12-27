export type OffloadMode = "discovery" | "scan" | "both";

export interface OffloadOptions {
	mode: OffloadMode;
	batchSize: number;
	dailyCap: number;
	delayMs: number;
	concurrency: number;
	stateFile: string;
	dryRun: boolean;
	help: boolean;
}

export const DEFAULT_OFFLOAD_OPTIONS: OffloadOptions = {
	mode: "both",
	batchSize: 25,
	dailyCap: 200,
	delayMs: 1500,
	concurrency: 1,
	stateFile: ".offload-state.json",
	dryRun: false,
	help: false,
};

const MAX_BATCH_SIZE = 50;
const MAX_CONCURRENCY = 2;
const MAX_DAILY_CAP = 500;

function readFlag(argv: string[], name: string): string | undefined {
	const index = argv.indexOf(name);
	if (index === -1) return undefined;
	return argv[index + 1];
}

function hasFlag(argv: string[], name: string): boolean {
	return argv.includes(name);
}

function parsePositiveInt(raw: string | undefined, fallback: number, max: number): number {
	if (raw === undefined) return fallback;
	const value = Number(raw);
	if (!Number.isFinite(value) || value <= 0) return fallback;
	return Math.min(max, Math.floor(value));
}

export function parseOffloadArgs(argv: string[], env: NodeJS.ProcessEnv = process.env): OffloadOptions {
	const modeRaw = readFlag(argv, "--mode") ?? env.OFFLOAD_MODE ?? DEFAULT_OFFLOAD_OPTIONS.mode;
	const mode: OffloadMode = modeRaw === "discovery" || modeRaw === "scan" || modeRaw === "both" ? modeRaw : DEFAULT_OFFLOAD_OPTIONS.mode;
	return {
		mode,
		batchSize: parsePositiveInt(readFlag(argv, "--batch-size") ?? env.OFFLOAD_BATCH_SIZE, DEFAULT_OFFLOAD_OPTIONS.batchSize, MAX_BATCH_SIZE),
		dailyCap: parsePositiveInt(readFlag(argv, "--daily-cap") ?? env.OFFLOAD_DAILY_CAP, DEFAULT_OFFLOAD_OPTIONS.dailyCap, MAX_DAILY_CAP),
		delayMs: parsePositiveInt(readFlag(argv, "--delay-ms") ?? env.OFFLOAD_DELAY_MS, DEFAULT_OFFLOAD_OPTIONS.delayMs, 30_000),
		concurrency: parsePositiveInt(readFlag(argv, "--concurrency") ?? env.OFFLOAD_CONCURRENCY, DEFAULT_OFFLOAD_OPTIONS.concurrency, MAX_CONCURRENCY),
		stateFile: readFlag(argv, "--state-file") ?? env.OFFLOAD_STATE_FILE ?? DEFAULT_OFFLOAD_OPTIONS.stateFile,
		dryRun: hasFlag(argv, "--dry-run") || env.OFFLOAD_DRY_RUN === "1" || env.OFFLOAD_DRY_RUN === "true",
		help: hasFlag(argv, "--help") || hasFlag(argv, "-h"),
	};
}

export function offloadHelpText(): string {
	return `Usage: npm run offload -- [options]
   or: npx tsx scripts/offload-runner.ts [options]

Safely offload GitHub topic discovery and plugin scanning from the production Worker.

Options:
  --mode discovery|scan|both   Work to perform (default: both)
  --batch-size N               Discovery ingest batch size, max 50 (default: 25)
  --daily-cap N                Max repositories processed per UTC day, max 500 (default: 200)
  --delay-ms N                 Pause between GitHub and ingest calls (default: 1500)
  --concurrency N              Scan concurrency, max 2 (default: 1)
  --state-file PATH            Local checkpoint JSON (default: .offload-state.json)
  --dry-run                    Discover/scan locally without writing to production
  --help                       Show this help

Environment:
  OFFLOAD_GITHUB_TOKEN or GITHUB_TOKEN
  MARKET_BASE_URL
  INTERNAL_API_SECRET          Required unless --dry-run
`;
}
