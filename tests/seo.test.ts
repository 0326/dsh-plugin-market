import { describe, expect, it } from "vitest";

import type { PluginDetail, PluginListItem } from "../src/worker/db/repository";
import type { PluginReadmeContent } from "../src/worker/github/readme-content";
import { buildExploreSeoBody, buildHomeSeoBody, buildLandingSeoBody, buildPluginJsonLd, buildPluginSeoBody, buildSitemapXml, isIndexableLandingPath, isSeoPagePath, resolveSeoSpec } from "../src/worker/seo";

function plugin(overrides: Partial<PluginListItem> = {}): PluginListItem {
	return {
		owner: "acme",
		repo: "dsh-demo",
		fullName: "acme/dsh-demo",
		description: "A demo DSH plugin",
		stars: 10,
		verificationStatus: "FORMAT_VERIFIED",
		compatibilityStatus: "COMPATIBLE",
		securityStatus: "PASS",
		maintenanceStatus: "ACTIVE",
		riskLevel: "LOW",
		packageName: "@acme/dsh-demo",
		latestCommitSha: "abc123",
		updatedAt: "2026-08-17T06:00:00.000Z",
		previewImageUrl: null,
		...overrides,
	};
}

function pluginDetail(): PluginDetail {
	return {
		...plugin(),
		htmlUrl: "https://github.com/acme/dsh-demo",
		forks: 2,
		licenseSpdx: "MIT",
		featured: 1,
		metadataJson: JSON.stringify({ packageVersion: "1.2.3", capabilities: ["search"], pluginTypes: ["tool"] }),
		scannerVersion: "1.0.0",
		scannedAt: "2026-08-17T06:00:00.000Z",
		findings: [],
	};
}

describe("buildSitemapXml", () => {
	it("includes static, guide, plugin, and multi-plugin publisher URLs with lastmod", () => {
		const xml = buildSitemapXml([plugin(), plugin({ repo: "dsh-second", fullName: "acme/dsh-second" })]);
		expect(xml).toContain("https://dsh-plugin.market/");
		expect(xml).toContain("https://dsh-plugin.market/plugins");
		expect(xml).toContain("https://dsh-plugin.market/trust");
		expect(xml).toContain("https://dsh-plugin.market/guide/what-is-dsh-plugin");
		expect(xml).toContain("https://dsh-plugin.market/guide/install-dsh-plugin");
		expect(xml).toContain("https://dsh-plugin.market/guide/choose-dsh-plugin");
		expect(xml).toContain("https://dsh-plugin.market/plugin/acme/dsh-demo");
		expect(xml).toContain("https://dsh-plugin.market/publisher/acme");
		expect(xml).toContain("2026-08-17T06:00:00.000Z");
	});

	it("includes only explicitly approved landing paths", () => {
		const xml = buildSitemapXml([plugin(), plugin({ repo: "dsh-second", fullName: "acme/dsh-second" })], ["/plugins/security", "/plugins/popular"]);
		expect(xml).toContain("https://dsh-plugin.market/plugins/security");
		expect(xml).toContain("https://dsh-plugin.market/plugins/popular");
		expect(isIndexableLandingPath("/plugins/security")).toBe(true);
		expect(isSeoPagePath("/plugins/security")).toBe(true);
	});

	it("URL-encodes path segments", () => {
		const xml = buildSitemapXml([
			plugin({ owner: "acme team", repo: "plugin one", fullName: "acme team/plugin one" }),
			plugin({ owner: "acme team", repo: "plugin two", fullName: "acme team/plugin two" }),
		]);
		expect(xml).toContain("/plugin/acme%20team/plugin%20one");
		expect(xml).toContain("/publisher/acme%20team");
	});
});

describe("edge SEO bodies", () => {
	it("links to the registry and installation guide in homepage HTML without JavaScript", () => {
		const html = buildHomeSeoBody();
		expect(html).toContain('data-dsh-edge-body="home"');
		expect(html).toContain('<a href="/plugins">Browse DSH plugins</a>');
		expect(html).toContain('<a href="/guide/install-dsh-plugin">Read the DSH plugin installation guide</a>');
	});

	it("renders crawlable plugin links for the explore page", () => {
		const html = buildExploreSeoBody([plugin()]);
		expect(html).toContain("<h1>Explore DSH Plugins</h1>");
		expect(html).toContain('href="/plugin/acme/dsh-demo"');
		expect(html).toContain("A demo DSH plugin");
		expect(html).toContain("FORMAT_VERIFIED · Saved scan: COMPATIBLE · ACTIVE");
	});
});

describe("guide SEO", () => {
	it("serves all supported guides through the SEO worker", () => {
		expect(isSeoPagePath("/guide/what-is-dsh-plugin")).toBe(true);
		expect(isSeoPagePath("/guide/install-dsh-plugin")).toBe(true);
		expect(isSeoPagePath("/guide/choose-dsh-plugin")).toBe(true);
		expect(isSeoPagePath("/guide/not-a-guide")).toBe(true);
	});

	it("returns indexable metadata and BreadcrumbList for a supported guide", async () => {
		const spec = await resolveSeoSpec("/guide/install-dsh-plugin", {} as D1Database);
		expect(spec.status).toBeUndefined();
		expect(spec.canonicalPath).toBe("/guide/install-dsh-plugin");
		expect(spec.robots).toContain("index,follow");
		expect(spec.title).toContain("Install a DSH Plugin");
		expect(JSON.stringify(spec.jsonLd)).toContain("BreadcrumbList");
		expect(JSON.stringify(spec.jsonLd)).toContain("DeepSeek Harness");
	});

	it("returns a real noindex 404 spec for unknown guide paths", async () => {
		const spec = await resolveSeoSpec("/guide/not-a-guide", {} as D1Database);
		expect(spec.status).toBe(404);
		expect(spec.robots).toBe("noindex,nofollow");
	});
});

describe("buildPluginJsonLd", () => {
	it("exposes plugin identity and trust signals", () => {
		const detail = pluginDetail();
		const json = buildPluginJsonLd(detail, "/plugin/acme/dsh-demo", "A demo DSH plugin") as { "@graph": Array<Record<string, unknown>> };
		const software = json["@graph"].find((node) => node["@type"] === "SoftwareSourceCode");
		expect(software).toBeTruthy();
		expect(software?.codeRepository).toBe("https://github.com/acme/dsh-demo");
		expect(software?.version).toBe("1.2.3");
		expect(String(software?.keywords)).toContain("DeepSeek Harness");
		expect(JSON.stringify(software?.additionalProperty)).toContain("FORMAT_VERIFIED");
		expect(JSON.stringify(software?.additionalProperty)).toContain("abc123");
		expect(JSON.stringify(json)).toContain("Organization");
	});
});

describe("buildPluginSeoBody", () => {
	it("renders indexable plugin detail and README HTML pinned to the scanned commit", () => {
		const readme: PluginReadmeContent = {
			owner: "acme",
			repo: "dsh-demo",
			path: "docs/README.md",
			language: "unknown",
			fallback: false,
			ref: "abc123",
			html: '<h2>Install</h2><p><a href="guide.md">Guide</a></p><img src="images/demo.png">',
			sourceUrl: "https://github.com/acme/dsh-demo/blob/abc123/docs/README.md",
		};
		const html = buildPluginSeoBody(pluginDetail(), readme);
		expect(html).toContain("acme/dsh-demo");
		expect(html).toContain("FORMAT_VERIFIED");
		expect(html).toContain("COMPATIBLE");
		expect(html).toContain("README");
		expect(html).toContain("<h2>Install</h2>");
		expect(html).toContain("https://github.com/acme/dsh-demo/blob/abc123/docs/guide.md");
		expect(html).toContain("https://raw.githubusercontent.com/acme/dsh-demo/abc123/docs/images/demo.png");
		expect(html).toContain("Scanner version");
		expect(html).toContain("Latest scan evidence");
		expect(html).toContain("dsh plugin --profile web add github:acme/dsh-demo#abc123");
	});

	it("preserves an old verdict and marks the current registry baseline as unevaluated", () => {
		const html = buildPluginSeoBody({
			...pluginDetail(),
			scannerVersion: "0.4.1+dsh.0.2.2-rc.5.cordis.4.1.0",
		}, null, [], { dshVersion: "0.3.0-rc.2", cordisVersion: "4.2.0" });
		expect(html).toContain("COMPATIBLE against DSH 0.2.2-rc.5 / Cordis 4.1.0.");
		expect(html).toContain("did not check the current registry baseline (DSH 0.3.0-rc.2 / Cordis 4.2.0).");
		expect(html).toContain("github:acme/dsh-demo#abc123");
	});

	it("uses recorded scan metadata and does not flag matching baselines", () => {
		const baseline = { dshVersion: "0.3.0-rc.2", cordisVersion: "4.2.0" };
		const html = buildPluginSeoBody({
			...pluginDetail(),
			metadataJson: JSON.stringify({ compatibilityBaseline: baseline }),
		}, null, [], baseline);
		expect(html).toContain("COMPATIBLE against DSH 0.3.0-rc.2 / Cordis 4.2.0.");
		expect(html).not.toContain("did not check the current registry baseline");
	});

	it("does not infer current compatibility for older scans with no recorded versions", () => {
		const html = buildPluginSeoBody({ ...pluginDetail(), scannerVersion: "0.4.1", metadataJson: "{}" }, null);
		expect(html).toContain("The evaluated versions were not recorded");
		expect(html).not.toContain("align with the current compatibility baseline");
	});

	it("renders related plugin links for evidence-led discovery", () => {
		const html = buildPluginSeoBody(pluginDetail(), null, [plugin({ repo: "dsh-related", fullName: "acme/dsh-related" })]);
		expect(html).toContain("Related DSH plugins");
		expect(html).toContain("/plugin/acme/dsh-related");
	});
});

describe("landing SEO", () => {
	function dbWithPlugins(items: PluginListItem[]): D1Database {
		return { prepare: () => ({ bind: () => ({ all: async () => ({ results: items }) }) }) } as never;
	}

	it("indexes a landing page only after the real plugin threshold is met", async () => {
		const items = [plugin(), plugin({ repo: "dsh-two", fullName: "acme/dsh-two" }), plugin({ repo: "dsh-three", fullName: "acme/dsh-three" })];
		const spec = await resolveSeoSpec("/plugins/security", dbWithPlugins(items));
		expect(spec.status).toBeUndefined();
		expect(spec.canonicalPath).toBe("/plugins/security");
		expect(JSON.stringify(spec.jsonLd)).toContain("BreadcrumbList");
	});

	it("returns a real noindex 404 for an underfilled landing page", async () => {
		const spec = await resolveSeoSpec("/plugins/security", dbWithPlugins([plugin()]));
		expect(spec.status).toBe(404);
		expect(spec.robots).toBe("noindex,nofollow");
	});

	it("renders a non-generic landing page with registry entries and trust context", () => {
		const html = buildLandingSeoBody({
			slug: "security",
			title: "Security",
			definition: "Static security signals.",
			kind: "capability",
			capability: "SECURITY",
			items: [plugin()],
		});
		expect(html).toContain("Security DSH Plugins");
		expect(html).toContain("/plugin/acme/dsh-demo");
		expect(html).toContain("Read the trust model");
	});
});
