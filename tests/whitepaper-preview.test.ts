import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { parseRoute } from "../src/react-app/lib/router";
import manifest from "../src/react-app/content/whitepaper/manifest.json";
import { WHITEPAPER_LATEST_PUBLISHED, WHITEPAPER_PUBLISHED_RELEASES } from "../src/shared/whitepaper-release";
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

	it("does not promote a preview through the latest redirect or published release list", () => {
		expect(upstreamLatest).not.toBe(WHITEPAPER_LATEST_PUBLISHED);
		expect(canonicalRedirect(new Request("https://" + host + "/latest/overview"))?.headers.get("location"))
			.toBe("https://" + host + "/" + WHITEPAPER_LATEST_PUBLISHED + "/overview");
		expect(WHITEPAPER_PUBLISHED_RELEASES.map((release) => release.id)).not.toContain(upstreamLatest);
	});
});
