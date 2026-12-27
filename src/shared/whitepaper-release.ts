import manifestRaw from "../react-app/content/whitepaper/manifest.json?raw";

interface WhitepaperReleaseRecord {
	id: string;
	releasedAt: string;
	status: string;
	groups: Array<{
		order: number;
		articles: string[];
	}>;
}

interface WhitepaperManifestArticle {
	id: string;
	slug: string;
	title: string;
}

interface WhitepaperManifest {
	policy: {
		latestPublished: string;
		upstreamLatest?: string;
	};
	articles: WhitepaperManifestArticle[];
	versions: WhitepaperReleaseRecord[];
}

export interface WhitepaperCatalogChapter {
	id: string;
	slug: string;
	title: string;
}

export interface WhitepaperCatalogVersion {
	id: string;
	status: "preview" | "published";
	chapters: WhitepaperCatalogChapter[];
}

const manifest = JSON.parse(manifestRaw) as WhitepaperManifest;

if (!manifest.policy?.latestPublished) throw new Error("Whitepaper manifest is missing policy.latestPublished");

const articlesById = new Map(manifest.articles.map((article) => [article.id, article]));

function catalogStatus(status: string): "preview" | "published" {
	return status === "published" ? "published" : "preview";
}

function chaptersForVersion(version: WhitepaperReleaseRecord): WhitepaperCatalogChapter[] {
	return [...version.groups]
		.sort((a, b) => a.order - b.order)
		.flatMap((group) => group.articles.map((articleId) => {
			const article = articlesById.get(articleId);
			if (!article) throw new Error(`Whitepaper article is missing from canonical manifest: ${articleId}`);
			return { id: article.id, slug: article.slug, title: article.title };
		}));
}

export const WHITEPAPER_LATEST_PUBLISHED = manifest.policy.latestPublished;
export const WHITEPAPER_DEFAULT_VERSION = manifest.versions.find((version) => version.id === manifest.policy.upstreamLatest)?.id
	?? WHITEPAPER_LATEST_PUBLISHED;
export const WHITEPAPER_PUBLISHED_RELEASES = manifest.versions.filter((item) => item.status === "published");
export const WHITEPAPER_CATALOG_VERSIONS: WhitepaperCatalogVersion[] = manifest.versions.map((version) => ({
	id: version.id,
	status: catalogStatus(version.status),
	chapters: chaptersForVersion(version),
}));

const catalogById = new Map(WHITEPAPER_CATALOG_VERSIONS.map((version) => [version.id, version]));

export function getWhitepaperCatalogVersion(id: string): WhitepaperCatalogVersion | undefined {
	return catalogById.get(id);
}

export function isWhitepaperVersionIndexable(version: WhitepaperCatalogVersion): boolean {
	return version.status === "published";
}
