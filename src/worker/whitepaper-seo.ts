import {
	WHITEPAPER_ORIGIN,
	whitepaperPath,
} from "../shared/site-routing";
import {
	getWhitepaperCatalogVersion,
	isWhitepaperVersionIndexable,
	type WhitepaperCatalogChapter,
	type WhitepaperCatalogVersion,
} from "../shared/whitepaper-release";
import type { Env } from "./env";

export const WHITEPAPER_SITE_NAME = "DSH Developer Whitepaper";
const DEFAULT_IMAGE = "https://dsh-plugin.market/kun.png";
const INDEXABLE_ROBOTS = "index,follow,max-image-preview:large,max-snippet:-1";
const PREVIEW_ROBOTS = "noindex,follow";
const NOT_FOUND_ROBOTS = "noindex,nofollow";
const CHAPTER_DESCRIPTION = "Versioned DeepSeek Harness developer whitepaper sourced only from official code and documentation.";
const VERSIONS_DESCRIPTION = "Browse complete version snapshots of the DSH Developer Whitepaper.";

export interface WhitepaperSeoSpec {
	title: string;
	description: string;
	canonicalPath: string;
	image: string;
	robots: string;
	jsonLd: Record<string, unknown>;
	status?: number;
}

function htmlEscape(value: string): string {
	return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function safeDecode(value: string): string | null {
	try {
		return decodeURIComponent(value);
	} catch {
		return null;
	}
}

function normalizePathname(pathname: string): string {
	if (pathname.length > 1) return pathname.replace(/\/+$/, "") || "/";
	return pathname || "/";
}

function serializeJsonLd(value: Record<string, unknown>): string {
	return JSON.stringify(value).replace(/</g, "\\u003c");
}

function whitepaperGraph(path: string, title: string, description: string): Record<string, unknown> {
	const url = `${WHITEPAPER_ORIGIN}${path}`;
	return {
		"@context": "https://schema.org",
		"@graph": [
			{
				"@type": "WebSite",
				"@id": `${WHITEPAPER_ORIGIN}/#website`,
				url: `${WHITEPAPER_ORIGIN}/`,
				name: WHITEPAPER_SITE_NAME,
				description: CHAPTER_DESCRIPTION,
				inLanguage: ["zh-CN", "en"],
			},
			{
				"@type": "WebPage",
				"@id": `${url}#webpage`,
				url,
				name: title,
				description,
				isPartOf: { "@id": `${WHITEPAPER_ORIGIN}/#website` },
			},
		],
	};
}

function chapterTitle(version: WhitepaperCatalogVersion): string {
	return `DSH ${version.id} Developer Whitepaper — ${WHITEPAPER_SITE_NAME}`;
}

function pageSpec(path: string, title: string, description: string, robots: string): WhitepaperSeoSpec {
	return {
		title,
		description,
		canonicalPath: path,
		image: DEFAULT_IMAGE,
		robots,
		jsonLd: whitepaperGraph(path, title, description),
	};
}

function notFoundSpec(pathname: string): WhitepaperSeoSpec {
	const title = `Not Found — ${WHITEPAPER_SITE_NAME}`;
	const description = "The requested DSH Developer Whitepaper page was not found.";
	return {
		...pageSpec(pathname, title, description, NOT_FOUND_ROBOTS),
		status: 404,
	};
}

function chapterForSlug(version: WhitepaperCatalogVersion, slug: string): WhitepaperCatalogChapter | undefined {
	return version.chapters.find((chapter) => chapter.slug === slug);
}

function defaultChapter(version: WhitepaperCatalogVersion): WhitepaperCatalogChapter | undefined {
	return version.chapters[0];
}

export function isWhitepaperStaticAssetPath(pathname: string): boolean {
	if (pathname.startsWith("/whitepaper/diagrams/") || pathname.startsWith("/assets/")) return true;
	const lastSegment = pathname.split("/").filter(Boolean).at(-1) ?? "";
	// Version ids such as v0.1.5-rc.2 contain dots; only treat lettered extensions as files.
	return /\.[A-Za-z][A-Za-z0-9]{0,8}$/.test(lastSegment);
}

export function resolveWhitepaperSeoSpec(pathname: string): WhitepaperSeoSpec {
	const normalized = normalizePathname(pathname);
	if (normalized === "/versions") {
		return pageSpec(
			"/versions",
			`DSH Whitepaper Versions — ${WHITEPAPER_SITE_NAME}`,
			VERSIONS_DESCRIPTION,
			INDEXABLE_ROBOTS,
		);
	}

	const segments = normalized.split("/").filter(Boolean);
	if (segments.length === 1 || segments.length === 2) {
		const versionId = safeDecode(segments[0] ?? "");
		if (!versionId) return notFoundSpec(normalized);
		const version = getWhitepaperCatalogVersion(versionId);
		if (!version) return notFoundSpec(normalized);

		const requestedSlug = segments.length === 2 ? safeDecode(segments[1] ?? "") : defaultChapter(version)?.slug;
		if (!requestedSlug) return notFoundSpec(normalized);
		const chapter = chapterForSlug(version, requestedSlug);
		if (!chapter) return notFoundSpec(normalized);

		const canonicalPath = whitepaperPath(version.id, chapter.slug);
		const robots = isWhitepaperVersionIndexable(version) ? INDEXABLE_ROBOTS : PREVIEW_ROBOTS;
		return pageSpec(canonicalPath, chapterTitle(version), CHAPTER_DESCRIPTION, robots);
	}

	return notFoundSpec(normalized);
}

function replaceTag(html: string, pattern: RegExp, replacement: string): string {
	return pattern.test(html) ? html.replace(pattern, replacement) : html;
}

function replaceAttr(html: string, tagPattern: RegExp, attr: string, value: string): string {
	return html.replace(tagPattern, (tag) => {
		const attrPattern = new RegExp(`\\s${attr}="[^"]*"`);
		if (attrPattern.test(tag)) return tag.replace(attrPattern, ` ${attr}="${htmlEscape(value)}"`);
		return tag.replace(/\/?>$/, (end) => ` ${attr}="${htmlEscape(value)}"${end}`);
	});
}

export function applyWhitepaperSeoToHtml(html: string, spec: WhitepaperSeoSpec): string {
	const canonical = `${WHITEPAPER_ORIGIN}${spec.canonicalPath}`;
	const escapedTitle = htmlEscape(spec.title);
	let next = html;
	next = replaceTag(next, /<title>[^<]*<\/title>/, `<title>${escapedTitle}</title>`);
	next = replaceAttr(next, /<meta\s+name="description"[^>]*>/, "content", spec.description);
	next = replaceAttr(next, /<meta\s+name="robots"[^>]*>/, "content", spec.robots);
	next = replaceAttr(next, /<link\s+rel="canonical"[^>]*>/, "href", canonical);
	next = replaceAttr(next, /<link\s+rel="sitemap"[^>]*>/, "href", `${WHITEPAPER_ORIGIN}/sitemap.xml`);
	next = replaceAttr(next, /<meta\s+property="og:site_name"[^>]*>/, "content", WHITEPAPER_SITE_NAME);
	next = replaceAttr(next, /<meta\s+property="og:title"[^>]*>/, "content", spec.title);
	next = replaceAttr(next, /<meta\s+property="og:description"[^>]*>/, "content", spec.description);
	next = replaceAttr(next, /<meta\s+property="og:url"[^>]*>/, "content", canonical);
	next = replaceAttr(next, /<meta\s+property="og:image"[^>]*>/, "content", spec.image);
	next = replaceAttr(next, /<meta\s+property="og:image:alt"[^>]*>/, "content", spec.title);
	next = replaceAttr(next, /<meta\s+name="twitter:card"[^>]*>/, "content", "summary_large_image");
	next = replaceAttr(next, /<meta\s+name="twitter:title"[^>]*>/, "content", spec.title);
	next = replaceAttr(next, /<meta\s+name="twitter:description"[^>]*>/, "content", spec.description);
	next = replaceAttr(next, /<meta\s+name="twitter:image"[^>]*>/, "content", spec.image);
	next = replaceTag(
		next,
		/<script id="seo-jsonld" type="application\/ld\+json">[\s\S]*?<\/script>/,
		`<script id="seo-jsonld" type="application/ld+json">${serializeJsonLd(spec.jsonLd)}</script>`,
	);
	if (!next.includes('name="dsh-edge-seo"')) {
		next = next.replace("</head>", `\t\t<meta name="dsh-edge-seo" content="${htmlEscape(spec.canonicalPath)}">\n\t</head>`);
	}
	return next;
}

function spaShell(request: Request, env: Env): Promise<Response> {
	return env.ASSETS.fetch(new Request(new URL("/", request.url).toString(), request));
}

export async function renderWhitepaperSeoPage(request: Request, env: Env, spec: WhitepaperSeoSpec): Promise<Response> {
	const assetResponse = await spaShell(request, env);
	const contentType = assetResponse.headers.get("content-type") ?? "";
	if (!contentType.includes("text/html")) return assetResponse;

	const html = applyWhitepaperSeoToHtml(await assetResponse.text(), spec);
	const headers = new Headers(assetResponse.headers);
	headers.set("content-type", "text/html; charset=utf-8");
	headers.set("cache-control", spec.status === 404 ? "no-store" : "public, max-age=60, s-maxage=300, stale-while-revalidate=86400");
	return new Response(html, {
		status: spec.status ?? 200,
		statusText: spec.status === 404 ? "Not Found" : assetResponse.statusText,
		headers,
	});
}

export async function handleWhitepaperRequest(request: Request, env: Env): Promise<Response> {
	const url = new URL(request.url);
	if (url.pathname.startsWith("/whitepaper/diagrams/") || isWhitepaperStaticAssetPath(url.pathname)) {
		return env.ASSETS.fetch(request);
	}
	return renderWhitepaperSeoPage(request, env, resolveWhitepaperSeoSpec(url.pathname));
}
