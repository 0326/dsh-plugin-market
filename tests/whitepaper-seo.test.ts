import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { WHITEPAPER_ORIGIN } from "../src/shared/site-routing";
import {
	WHITEPAPER_CATALOG_VERSIONS,
	WHITEPAPER_DEFAULT_VERSION,
	WHITEPAPER_LATEST_PUBLISHED,
	getWhitepaperCatalogVersion,
} from "../src/shared/whitepaper-release";
import { canonicalRedirect } from "../src/worker/canonical";
import type { Env } from "../src/worker/env";
import {
	applyWhitepaperSeoToHtml,
	handleWhitepaperRequest,
	isWhitepaperStaticAssetPath,
	resolveWhitepaperSeoSpec,
	WHITEPAPER_SITE_NAME,
} from "../src/worker/whitepaper-seo";

const indexHtml = readFileSync("index.html", "utf8");
const publishedVersion = WHITEPAPER_LATEST_PUBLISHED;
const previewVersion = WHITEPAPER_CATALOG_VERSIONS.find((version) => version.status === "preview")?.id ?? "v0.4.0-rc.1";

function htmlEnv(shell = indexHtml): Env {
	return {
		ASSETS: {
			fetch: async (input: RequestInfo | URL) => {
				const request = input instanceof Request ? input : new Request(String(input));
				const url = new URL(request.url);
				if (url.pathname === "/" || url.pathname === "") {
					return new Response(shell, { headers: { "content-type": "text/html; charset=utf-8" } });
				}
				if (url.pathname.startsWith("/whitepaper/diagrams/") || url.pathname.endsWith(".png") || url.pathname.endsWith(".svg")) {
					return new Response("asset", { status: 200, headers: { "content-type": "image/svg+xml" } });
				}
				return new Response("missing", { status: 404, headers: { "content-type": "text/plain" } });
			},
		},
	} as Env;
}

async function fetchWhitepaper(path: string): Promise<Response> {
	return handleWhitepaperRequest(new Request(`${WHITEPAPER_ORIGIN}${path}`), htmlEnv());
}

function expectWhitepaperHtml(html: string, expected: { canonicalPath: string; title: string; robots: string }): void {
	expect(html).toContain(`<title>${expected.title}</title>`);
	expect(html).toContain(`<link rel="canonical" href="${WHITEPAPER_ORIGIN}${expected.canonicalPath}" />`);
	expect(html).toContain(`<meta name="robots" content="${expected.robots}" />`);
	expect(html).toContain(`<meta property="og:title" content="${expected.title}" />`);
	expect(html).toContain(`<meta property="og:url" content="${WHITEPAPER_ORIGIN}${expected.canonicalPath}" />`);
	expect(html).toContain(`<meta property="og:site_name" content="${WHITEPAPER_SITE_NAME}" />`);
	expect(html).toContain(`<meta name="twitter:title" content="${expected.title}" />`);
	expect(html).toContain(`<link rel="sitemap" type="application/xml" title="Sitemap" href="${WHITEPAPER_ORIGIN}/sitemap.xml" />`);
	expect(html).not.toContain('href="https://dsh-plugin.market/"');
	expect(html).not.toContain("DSH Plugin Market — DeepSeek Harness Plugin Registry");
}

describe("whitepaper catalog", () => {
	it("loads published and preview versions with chapter slugs from the canonical manifest", () => {
		expect(getWhitepaperCatalogVersion(publishedVersion)?.status).toBe("published");
		expect(getWhitepaperCatalogVersion(previewVersion)?.status).toBe("preview");
		expect(getWhitepaperCatalogVersion(publishedVersion)?.chapters.some((chapter) => chapter.slug === "overview")).toBe(true);
		expect(getWhitepaperCatalogVersion(previewVersion)?.chapters.some((chapter) => chapter.slug === "overview")).toBe(true);
	});
});

describe("whitepaper SEO specs", () => {
	it("marks published chapter pages indexable with a whitepaper canonical path", () => {
		const spec = resolveWhitepaperSeoSpec(`/${publishedVersion}/overview`);
		expect(spec.status).toBeUndefined();
		expect(spec.canonicalPath).toBe(`/${publishedVersion}/overview`);
		expect(spec.robots).toContain("index,follow");
		expect(spec.title).toBe(`DSH ${publishedVersion} Developer Whitepaper — ${WHITEPAPER_SITE_NAME}`);
		expect(spec.description).toContain("DeepSeek Harness developer whitepaper");
	});

	it("marks preview chapter pages noindex while keeping a whitepaper canonical path", () => {
		const spec = resolveWhitepaperSeoSpec(`/${previewVersion}/overview`);
		expect(spec.status).toBeUndefined();
		expect(spec.canonicalPath).toBe(`/${previewVersion}/overview`);
		expect(spec.robots).toBe("noindex,follow");
		expect(spec.title).toContain(previewVersion);
	});

	it("treats the versions index as an indexable whitepaper page", () => {
		const spec = resolveWhitepaperSeoSpec("/versions");
		expect(spec.status).toBeUndefined();
		expect(spec.canonicalPath).toBe("/versions");
		expect(spec.robots).toContain("index,follow");
		expect(spec.title).toBe(`DSH Whitepaper Versions — ${WHITEPAPER_SITE_NAME}`);
	});

	it("canonicalizes a version-only path to that version's first chapter", () => {
		const spec = resolveWhitepaperSeoSpec(`/${publishedVersion}`);
		expect(spec.status).toBeUndefined();
		expect(spec.canonicalPath).toBe(`/${publishedVersion}/overview`);
		expect(spec.robots).toContain("index,follow");
	});

	it.each([
		"/does-not-exist-xyz",
		`/${previewVersion}/does-not-exist-xyz`,
		"/v9.9.9-unknown/overview",
		`/${publishedVersion}/overview/extra`,
		"/compare",
	])("returns a noindex 404 spec for unknown path %s", (path) => {
		const spec = resolveWhitepaperSeoSpec(path);
		expect(spec.status).toBe(404);
		expect(spec.robots).toBe("noindex,nofollow");
		expect(spec.title).toBe(`Not Found — ${WHITEPAPER_SITE_NAME}`);
	});
});

describe("whitepaper edge HTML", () => {
	it("rewrites published chapter HTML with whitepaper canonical, title, OG tags, and indexable robots", async () => {
		const response = await fetchWhitepaper(`/${publishedVersion}/runtime`);
		const html = await response.text();
		const spec = resolveWhitepaperSeoSpec(`/${publishedVersion}/runtime`);

		expect(response.status).toBe(200);
		expectWhitepaperHtml(html, spec);
		expect(html).toContain(`"url":"${WHITEPAPER_ORIGIN}/${publishedVersion}/runtime"`);
	});

	it("rewrites preview chapter HTML with whitepaper metadata and noindex robots", async () => {
		const response = await fetchWhitepaper(`/${previewVersion}/overview`);
		const html = await response.text();
		const spec = resolveWhitepaperSeoSpec(`/${previewVersion}/overview`);

		expect(response.status).toBe(200);
		expectWhitepaperHtml(html, spec);
		expect(html).toContain('content="noindex,follow"');
		expect(html).not.toContain("index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1");
	});

	it("rewrites the versions page HTML", async () => {
		const response = await fetchWhitepaper("/versions");
		const html = await response.text();
		expect(response.status).toBe(200);
		expectWhitepaperHtml(html, resolveWhitepaperSeoSpec("/versions"));
	});

	it.each([
		"/does-not-exist-xyz",
		`/${previewVersion}/does-not-exist-xyz`,
		"/v9.9.9-unknown/overview",
		`/${publishedVersion}/not-a-chapter`,
	])("returns HTTP 404 and noindex HTML for unknown path %s", async (path) => {
		const response = await fetchWhitepaper(path);
		const html = await response.text();
		expect(response.status).toBe(404);
		expect(response.headers.get("cache-control")).toBe("no-store");
		expect(html).toContain('<meta name="robots" content="noindex,nofollow" />');
		expect(html).toContain(`<title>Not Found — ${WHITEPAPER_SITE_NAME}</title>`);
		expect(html).toContain(`<link rel="canonical" href="${WHITEPAPER_ORIGIN}${path}" />`);
		expect(html).toContain('content="noindex,nofollow"');
		expect(html).not.toContain('content="index,follow');
	});

	it("applies the same metadata rewrite to the raw SPA shell", () => {
		const spec = resolveWhitepaperSeoSpec(`/${publishedVersion}/overview`);
		const html = applyWhitepaperSeoToHtml(indexHtml, spec);
		expectWhitepaperHtml(html, spec);
	});
});

describe("whitepaper assets and redirects", () => {
	it("does not treat version routes as static files", () => {
		expect(isWhitepaperStaticAssetPath(`/${publishedVersion}`)).toBe(false);
		expect(isWhitepaperStaticAssetPath(`/${publishedVersion}/overview`)).toBe(false);
		expect(isWhitepaperStaticAssetPath("/versions")).toBe(false);
		expect(isWhitepaperStaticAssetPath("/whitepaper/diagrams/v0.1.5-rc.2/turn-flow.svg")).toBe(true);
		expect(isWhitepaperStaticAssetPath("/favicon-32.png")).toBe(true);
		expect(isWhitepaperStaticAssetPath("/assets/index.js")).toBe(true);
	});

	it("passes diagram and image requests through to the asset binding", async () => {
		const diagram = await fetchWhitepaper("/whitepaper/diagrams/v0.1.5-rc.2/turn-flow.svg");
		const icon = await fetchWhitepaper("/favicon-32.png");
		expect(diagram.status).toBe(200);
		expect(icon.status).toBe(200);
		expect(diagram.headers.get("content-type")).toBe("image/svg+xml");
	});

	it("keeps root, latest, robots, and sitemap redirects outside page rendering", () => {
		expect(canonicalRedirect(new Request(`${WHITEPAPER_ORIGIN}/`))?.headers.get("location"))
			.toBe(`${WHITEPAPER_ORIGIN}/${WHITEPAPER_DEFAULT_VERSION}/overview`);
		expect(canonicalRedirect(new Request(`${WHITEPAPER_ORIGIN}/latest/overview`))?.status).toBe(302);
		expect(canonicalRedirect(new Request(`${WHITEPAPER_ORIGIN}/${publishedVersion}/overview`))).toBeNull();
		expect(canonicalRedirect(new Request(`${WHITEPAPER_ORIGIN}/versions`))).toBeNull();
	});

	it("keeps whitepaper robots.txt and sitemap.xml on their dedicated worker handlers", () => {
		const workerSource = readFileSync("src/worker/index.ts", "utf8");
		expect(workerSource).toContain('if (url.pathname === "/robots.txt")');
		expect(workerSource).toContain("whitepaperHost ? whitepaperRobots() : env.ASSETS.fetch(request)");
		expect(workerSource).toContain('if (url.pathname === "/sitemap.xml")');
		expect(workerSource).toContain('new URL("/whitepaper/sitemap.xml", request.url)');
		expect(workerSource.indexOf('if (url.pathname === "/robots.txt")')).toBeLessThan(workerSource.indexOf("if (whitepaperHost) return handleWhitepaperRequest"));
		expect(workerSource.indexOf('if (url.pathname === "/sitemap.xml")')).toBeLessThan(workerSource.indexOf("if (whitepaperHost) return handleWhitepaperRequest"));
	});
});
