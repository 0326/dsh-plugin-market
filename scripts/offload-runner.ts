import { GithubClient } from "../src/worker/github/client";
import { offloadHelpText, parseOffloadArgs } from "./offload/args";
import { MarketIngestClient } from "./offload/http";
import { runOffload } from "./offload/run";

async function main(): Promise<void> {
	const options = parseOffloadArgs(process.argv.slice(2));
	if (options.help) {
		console.log(offloadHelpText());
		return;
	}

	const githubToken = process.env.OFFLOAD_GITHUB_TOKEN || process.env.GITHUB_TOKEN || "";
	if (!githubToken) {
		console.error("OFFLOAD_GITHUB_TOKEN or GITHUB_TOKEN is required");
		process.exitCode = 1;
		return;
	}

	const baseUrl = process.env.MARKET_BASE_URL || "";
	const secret = process.env.INTERNAL_API_SECRET || "";
	if (!options.dryRun && (!baseUrl || !secret)) {
		console.error("MARKET_BASE_URL and INTERNAL_API_SECRET are required unless --dry-run");
		process.exitCode = 1;
		return;
	}

	const github = new GithubClient(githubToken, options.delayMs);
	const market = baseUrl && secret ? new MarketIngestClient({ baseUrl, secret, delayMs: options.delayMs }) : undefined;
	const result = await runOffload(options, { github, market });
	console.log(JSON.stringify({
		mode: options.mode,
		dryRun: result.dryRun,
		discovered: result.discovered,
		scanned: result.scanned,
		stoppedReason: result.stoppedReason,
		pendingScans: result.state.pendingScans.length,
		daily: result.state.daily,
	}));
	if (result.stoppedReason && result.stoppedReason !== "daily_cap_reached") process.exitCode = 1;
}

main().catch((err) => {
	console.error(err instanceof Error ? err.stack ?? err.message : String(err));
	process.exitCode = 1;
});
