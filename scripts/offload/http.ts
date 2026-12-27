export class OffloadStopError extends Error {
	constructor(
		message: string,
		readonly retryable: boolean = true,
	) {
		super(message);
		this.name = "OffloadStopError";
	}
}

export function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function withBackoff<T>(
	label: string,
	work: () => Promise<T>,
	opts: { retries?: number; baseDelayMs?: number; maxDelayMs?: number; sleepFn?: (ms: number) => Promise<void> } = {},
): Promise<T> {
	const retries = opts.retries ?? 5;
	const baseDelayMs = opts.baseDelayMs ?? 2_000;
	const maxDelayMs = opts.maxDelayMs ?? 60_000;
	const sleepFn = opts.sleepFn ?? sleep;
	let lastError: unknown;
	for (let attempt = 0; attempt <= retries; attempt++) {
		try {
			return await work();
		} catch (err) {
			lastError = err;
			const retryable = err instanceof OffloadStopError ? err.retryable : true;
			if (!retryable || attempt === retries) break;
			const delay = Math.min(maxDelayMs, baseDelayMs * 2 ** attempt);
			console.warn(`${label} failed (attempt ${attempt + 1}/${retries + 1}); backing off ${delay}ms`, err instanceof Error ? err.message : String(err));
			await sleepFn(delay);
		}
	}
	throw lastError instanceof Error ? lastError : new OffloadStopError(String(lastError));
}

export interface MarketClientOptions {
	baseUrl: string;
	secret: string;
	delayMs: number;
	fetchImpl?: typeof fetch;
	sleepFn?: (ms: number) => Promise<void>;
}

export class MarketIngestClient {
	constructor(private readonly opts: MarketClientOptions) {}

	private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
		const sleepFn = this.opts.sleepFn ?? sleep;
		if (this.opts.delayMs > 0) await sleepFn(this.opts.delayMs);
		const fetchImpl = this.opts.fetchImpl ?? fetch;
		const url = this.opts.baseUrl.replace(/\/$/, "") + path;
		const headers = new Headers(init.headers);
		headers.set("x-internal-secret", this.opts.secret);
		if (init.body && !headers.has("content-type")) headers.set("content-type", "application/json");
		const res = await fetchImpl(url, { ...init, headers });
		if (res.status === 429 || res.status >= 500) {
			throw new OffloadStopError(`worker ${res.status} for ${path}`, true);
		}
		const body = (await res.json().catch(() => ({}))) as T & { error?: string };
		if (!res.ok) {
			const retryable = res.status === 409 && body.error !== "stale_commit" && body.error !== "scanner_revision_mismatch";
			throw new OffloadStopError(`worker ${res.status} ${body.error ?? "error"} for ${path}`, retryable);
		}
		return body;
	}

	getRevision(): Promise<{ scannerVersion: string; scannerRevision: string; baseline: { dshVersion: string; cordisVersion: string; checkedAt: string } }> {
		return this.request("/api/internal/ingest/revision");
	}

	getPending(limit: number): Promise<{ items: Array<{ owner: string; name: string; fullName: string; defaultBranch: string | null }> }> {
		return this.request("/api/internal/ingest/pending?limit=" + encodeURIComponent(String(limit)));
	}

	ingestDiscovery(repositories: unknown[], enqueue = false): Promise<{
		accepted: number;
		inserted: number;
		pushedAtChanged: number;
		shaChanged: number;
		needsScan: Array<{ owner: string; repo: string; fullName: string; defaultBranch: string }>;
	}> {
		return this.request("/api/internal/ingest/discovery", {
			method: "POST",
			body: JSON.stringify({ repositories, enqueue }),
		});
	}

	ingestScan(payload: unknown): Promise<{ status: string }> {
		return this.request("/api/internal/ingest/scan", {
			method: "POST",
			body: JSON.stringify(payload),
		});
	}
}
