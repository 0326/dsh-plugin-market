import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { parseRoute } from "../src/react-app/lib/router";
import manifest from "../src/react-app/content/whitepaper/manifest.json";
import { WHITEPAPER_DEFAULT_VERSION, WHITEPAPER_LATEST_PUBLISHED, WHITEPAPER_PUBLISHED_RELEASES } from "../src/shared/whitepaper-release";
import { canonicalRedirect } from "../src/worker/canonical";

const host = "whitepaper.dsh-plugin.market";
const upstreamLatest = manifest.policy.upstreamLatest;

describe("whitepaper preview visibility", () => {
	it("registers the upstream preview's own migration chapter at a direct URL", () => {
		const route = parseRoute("/" + upstreamLatest + "/evolution", "", host);
		const preview = manifest.versions.find((version) => version.id === upstreamLatest);
		const article = manifest.articles.find((item) => item.slug === "evolution");
		expect(preview?.status).toBe("preview");
		expect(article).toBeDefined();
		expect(preview?.groups.flatMap((group) => group.articles)).toContain(article?.id);
		const markdown = readFileSync(preview!.contentRoot + "/" + article!.file, "utf8");
		expect(markdown).toContain("upstream_commit: " + preview!.commit);
		expect(route).toEqual({ name: "whitepaper", version: upstreamLatest, slug: "evolution" });
		expect(canonicalRedirect(new Request("https://" + host + "/" + upstreamLatest + "/evolution"))).toBeNull();
	});


	it.each(["v0.3.0-rc.1", "v0.3.0-rc.2", "v0.3.0-rc.3"])("keeps %s at its own fixed route", (version) => {
		expect(parseRoute("/" + version + "/evolution", "", host))
			.toEqual({ name: "whitepaper", version, slug: "evolution" });
		expect(canonicalRedirect(new Request("https://" + host + "/" + version + "/evolution"))).toBeNull();
	});

	it("opens the latest preview by default without promoting it to published", () => {
		expect(upstreamLatest).not.toBe(WHITEPAPER_LATEST_PUBLISHED);
		expect(WHITEPAPER_DEFAULT_VERSION).toBe(upstreamLatest);
		expect(canonicalRedirect(new Request("https://" + host + "/"))?.headers.get("location"))
			.toBe("https://" + host + "/" + upstreamLatest + "/overview");
		expect(canonicalRedirect(new Request("https://" + host + "/latest"))?.headers.get("location"))
			.toBe("https://" + host + "/" + upstreamLatest + "/overview");
		expect(canonicalRedirect(new Request("https://" + host + "/latest/overview"))?.headers.get("location"))
			.toBe("https://" + host + "/" + upstreamLatest + "/overview");
		expect(canonicalRedirect(new Request("https://" + host + "/" + WHITEPAPER_LATEST_PUBLISHED + "/overview"))).toBeNull();
		expect(WHITEPAPER_PUBLISHED_RELEASES.map((release) => release.id)).not.toContain(upstreamLatest);
	});
});
