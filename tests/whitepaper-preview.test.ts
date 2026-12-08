import { describe, expect, it } from "vitest";

import { parseRoute } from "../src/react-app/lib/router";
import { chapterForSlug, resolveWhitepaperVersion, WHITEPAPER_LATEST_VERSION, WHITEPAPER_UPSTREAM_LATEST } from "../src/react-app/lib/whitepaper";
import { WHITEPAPER_PUBLISHED_RELEASES } from "../src/shared/whitepaper-release";
import { canonicalRedirect } from "../src/worker/canonical";

const host = "whitepaper.dsh-plugin.market";

describe("whitepaper preview visibility", () => {
	it("resolves the upstream preview and its own migration chapter by direct URL", () => {
		const id = WHITEPAPER_UPSTREAM_LATEST;
		const route = parseRoute("/" + id + "/evolution", "", host);
		const preview = resolveWhitepaperVersion(id);
		expect(preview?.status).toBe("preview");
		expect(route).toEqual({ name: "whitepaper", version: id, slug: "evolution" });
		expect(preview && chapterForSlug(preview, "evolution")?.markdown).toContain(preview.upstreamCommit.slice(0, 8));
		expect(canonicalRedirect(new Request("https://" + host + "/" + id + "/evolution"))).toBeNull();
	});

	it("does not promote a preview through the latest redirect or published release list", () => {
		expect(WHITEPAPER_UPSTREAM_LATEST).not.toBe(WHITEPAPER_LATEST_VERSION);
		expect(canonicalRedirect(new Request("https://" + host + "/latest/overview"))?.headers.get("location"))
			.toBe("https://" + host + "/" + WHITEPAPER_LATEST_VERSION + "/overview");
		expect(WHITEPAPER_PUBLISHED_RELEASES.map((release) => release.id)).not.toContain(WHITEPAPER_UPSTREAM_LATEST);
	});
});
