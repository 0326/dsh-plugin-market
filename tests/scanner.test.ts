import { describe, expect, it } from "vitest";
import { analyzeBundle } from "../src/worker/scanner/bundle";
import { analyzeCompatibility, classifyConstraint, DEFAULT_BASELINE } from "../src/worker/scanner/compatibility";
import { analyzeMaintenance } from "../src/worker/scanner/maintenance";
import { parsePackageJson } from "../src/worker/scanner/manifest";
import { scanRepository } from "../src/worker/scanner";
import { computeBaseline } from "../src/worker/npm/baseline";
import { analyzeSecurity } from "../src/worker/scanner/security";
import { compareSemver, parseSemver, satisfiesRange } from "../src/worker/scanner/semver";
import type { RepoSnapshot } from "../src/worker/scanner/snapshot";
import type { ParsedPackageJson } from "../src/worker/domain/plugin";

function dshBundlePackage(overrides: Record<string, unknown> = {}): ParsedPackageJson {
	return {
		name: "my-plugin",
		version: "1.0.0",
		description: "A search plugin for DSH",
		license: "MIT",
		engines: { node: ">=18" },
		scripts: { prepare: "tsc" },
		dependencies: { "@deepseek-ai/cordis": "^4.0.0" },
		dsh: { bundle: { patch: "./cordis.patch.yml" } },
		...overrides,
	};
}

function snapshotFor(pkg: ParsedPackageJson, files: RepoSnapshot["files"] = []): RepoSnapshot {
	const base: RepoSnapshot["files"] = [
		{ path: "package.json", content: JSON.stringify(pkg) },
		{ path: "cordis.patch.yml", content: "plugins:\n  my-plugin:\n    module: ./dist/index.js\n" },
		{ path: "README.md", content: "# My Search Plugin" },
		{ path: "pnpm-lock.yaml", content: "lockfile" },
	];
	return { owner: "acme", repo: "my-plugin", defaultBranch: "main", commitSha: "abc123", files: [...base, ...files] };
}

describe("semver", () => {
	it("parses plain and prerelease versions", () => {
		expect(parseSemver("1.2.3")).toEqual({ major: 1, minor: 2, patch: 3, prerelease: [] });
		expect(parseSemver("v1.2.3")).toEqual({ major: 1, minor: 2, patch: 3, prerelease: [] });
		expect(parseSemver("1.2.3-rc.6")).toEqual({ major: 1, minor: 2, patch: 3, prerelease: ["rc", "6"] });
		expect(parseSemver("1.2")).toBeNull();
		expect(parseSemver("latest")).toBeNull();
	});

	it("orders prereleases correctly", () => {
		const rc4 = parseSemver("0.1.0-rc.4");
		const rc6 = parseSemver("0.1.0-rc.6");
		expect(rc4).not.toBeNull();
		expect(rc6).not.toBeNull();
		expect(compareSemver(rc4!, rc6!)).toBeLessThan(0);
		expect(compareSemver(parseSemver("1.0.0")!, parseSemver("1.0.0-rc.1")!)).toBeGreaterThan(0);
	});

	it("checks ranges conservatively", () => {
		expect(satisfiesRange("1.2.3", "^1.0.0").satisfied).toBe(true);
		expect(satisfiesRange("2.0.0", "^1.0.0").satisfied).toBe(false);
		expect(satisfiesRange("1.4.5", "~1.4.0").satisfied).toBe(true);
		expect(satisfiesRange("1.5.0", "~1.4.0").satisfied).toBe(false);
		expect(satisfiesRange("0.1.0-rc.6", "^0.1.0-rc.4").satisfied).toBe(true);
		expect(satisfiesRange("1.2.3", "garbage").satisfied).toBeNull();
	});

	it("evaluates OR ranges as alternatives rather than an AND expression", () => {
		expect(satisfiesRange("4.0.1", "^3.0.0 || ^4.0.0").satisfied).toBe(true);
		expect(satisfiesRange("4.0.1", "^2.0.0 || ^3.0.0").satisfied).toBe(false);
		expect(satisfiesRange("4.0.1", "^3.0.0 || workspace:*").satisfied).toBeNull();
	});
});

describe("manifest", () => {
	it("parses valid JSON", () => {
		const res = parsePackageJson(JSON.stringify(dshBundlePackage()));
		expect(res.ok).toBe(true);
		expect(res.manifest?.name).toBe("my-plugin");
	});

	it("rejects invalid and non-object JSON", () => {
		expect(parsePackageJson("not json").ok).toBe(false);
		expect(parsePackageJson("[1,2,3]").ok).toBe(false);
		expect(parsePackageJson(undefined).ok).toBe(false);
	});

	it("normalizes malformed field types instead of throwing", () => {
		const res = parsePackageJson(JSON.stringify({ keywords: "search", dependencies: { bad: 1 }, scripts: { prepare: 2 } }));
		expect(res.ok).toBe(true);
		expect(res.manifest?.keywords).toBeUndefined();
		expect(res.manifest?.dependencies).toEqual({});
		expect(res.manifest?.scripts).toEqual({});
	});
});

describe("bundle", () => {
	it("detects a valid DSH bundle", () => {
		const snap = snapshotFor(dshBundlePackage());
		const b = analyzeBundle(dshBundlePackage(), snap);
		expect(b.hasDshBundle).toBe(true);
		expect(b.hasCordisDependency).toBe(true);
		expect(b.patchExists).toBe(true);
		expect(b.patchParseable).toBe(true);
	});

	it("flags a missing patch file", () => {
		const pkg = dshBundlePackage();
		const snap = snapshotFor(pkg, []).files.filter((f) => f.path !== "cordis.patch.yml");
		const b = analyzeBundle(pkg, { ...snapshotFor(pkg), files: snap });
		expect(b.patchExists).toBe(false);
		expect(b.findings.some((f) => f.code === "PATCH_MISSING")).toBe(true);
	});

	it("does not verify arbitrary YAML-looking text", () => {
		const pkg = dshBundlePackage();
		const snap = snapshotFor(pkg);
		snap.files = snap.files.map((file) => file.path === "cordis.patch.yml" ? { ...file, content: "name: not-a-cordis-patch\n" } : file);
		const b = analyzeBundle(pkg, snap);
		expect(b.patchParseable).toBe(false);
	});

	it("does not treat a development-only Cordis dependency as a runtime plugin signal", () => {
		const pkg = { name: "build-tool", devDependencies: { "@deepseek-ai/cordis": "^4.0.0" } };
		expect(analyzeBundle(pkg, snapshotFor(pkg)).hasCordisDependency).toBe(false);
	});
});

describe("compatibility", () => {
	const baseline = { ...DEFAULT_BASELINE, dshVersion: "0.4.0-rc.2" };

	it("checks an engine-only bundle against the scanned DSH baseline and records the source", () => {
		const range = ">=0.2.0 <0.3.0 || 0.4.0-rc.1 || 0.4.0-rc.2";
		const snapshot = snapshotFor(dshBundlePackage({ engines: { node: ">=22", dsh: range }, dependencies: {} }));
		const maintenance = { archived: false, disabled: false, stars: 0, forks: 0 };
		const result = scanRepository({ snapshot, maintenance, baseline });
		expect(result.compatibilityStatus).toBe("COMPATIBLE");
		expect(result.metadata.compatibilityVerdicts).toMatchObject([
			{ packageName: "@deepseek-ai/dsh", constraint: range, source: "engines.dsh", status: "COMPATIBLE" },
		]);
		expect(result.metadata.dshDependencyRanges).toEqual({});
		expect(result.findings.some((f) => f.code === "NO_DSH_CONSTRAINT")).toBe(false);
		const next = scanRepository({ snapshot, maintenance, baseline: { ...baseline, dshVersion: "0.4.0-rc.3" } });
		expect(next.compatibilityStatus).toBe("INCOMPATIBLE");
	});

	it("includes prereleases when evaluating an engine range and supersedes the legacy DSH peer", () => {
		const result = analyzeCompatibility({
			engines: { dsh: ">=0.3.0 <0.4.0" },
			peerDependencies: { "@deepseek-ai/dsh": "0.2.0" },
		}, baseline);
		expect(result.status).toBe("LIKELY_COMPATIBLE");
		expect(result.verdicts.map((v) => v.source)).toEqual(["engines.dsh"]);
	});

	it("does not let the engine hide a conflicting Cordis constraint or direct dependency", () => {
		const result = analyzeCompatibility({
			engines: { dsh: baseline.dshVersion },
			peerDependencies: { "@deepseek-ai/cordis": "^2.0.0" },
			dependencies: { "@deepseek-ai/dsh": "0.2.0" },
		}, baseline);
		expect(result.status).toBe("INCOMPATIBLE");
		expect(result.verdicts.map((v) => v.status)).toEqual(["COMPATIBLE", "INCOMPATIBLE", "INCOMPATIBLE"]);
	});

	it.each(["", " ", "workspace:*", "latest", "garbage", 123])("keeps a malformed engine %j unknown without falling back to a peer", (dsh) => {
		const parsed = parsePackageJson(JSON.stringify({ engines: { dsh }, peerDependencies: { "@deepseek-ai/dsh": baseline.dshVersion } }));
		expect(analyzeCompatibility(parsed.manifest!, baseline).status).toBe("UNKNOWN");
	});

	it("keeps an invalid DSH baseline unknown", () => {
		expect(analyzeCompatibility({ engines: { dsh: "*" } }, { ...baseline, dshVersion: "invalid" }).status).toBe("UNKNOWN");
	});

	it("marks an older prerelease as OUTDATED", () => {
		const v = classifyConstraint("@deepseek-ai/dsh", "^0.1.0-rc.4", DEFAULT_BASELINE);
		expect(v.status).toBe("OUTDATED");
	});

	it("marks an unsatisfiable range as INCOMPATIBLE", () => {
		const v = classifyConstraint("@deepseek-ai/cordis", "^2.0.0", DEFAULT_BASELINE);
		expect(v.status).toBe("INCOMPATIBLE");
	});

	it("returns UNKNOWN when no DSH dependency is declared", () => {
		const res = analyzeCompatibility({ name: "x" });
		expect(res.status).toBe("UNKNOWN");
	});

	it("records per-dependency verdicts with constraint and source", () => {
		const res = analyzeCompatibility(
			{ name: "x", dependencies: { "@deepseek-ai/cordis": "^4.0.0" }, peerDependencies: { "@deepseek-ai/dsh": "^0.1.0-rc.6" } },
			DEFAULT_BASELINE,
		);
		expect(res.verdicts.length).toBe(2);
		expect(res.verdicts.find((v) => v.packageName === "@deepseek-ai/cordis")).toMatchObject({ constraint: "^4.0.0", source: "dependencies", status: "COMPATIBLE" });
		expect(res.verdicts.find((v) => v.packageName === "@deepseek-ai/dsh")).toMatchObject({ source: "peerDependencies" });
	});

	it("only compares packages with an explicitly configured compatibility baseline", () => {
		const res = analyzeCompatibility(
			{
				name: "x",
				dependencies: {
					"@deepseek-ai/cordis": "^4.0.0",
					"@deepseek-ai/cosmokit": "^1.8.0",
					"@deepseek-ai/cordis-plugin-http": "^1.0.0",
					"@deepseek-ai/dsh-storage": "^0.0.1-rc.1",
					"@deepseek-ai/schemastery": "^3.18.1",
				},
			},
			DEFAULT_BASELINE,
		);
		expect(res.status).toBe("COMPATIBLE");
		expect(res.verdicts.map((v) => v.packageName)).toEqual(["@deepseek-ai/cordis"]);
	});

	it("returns UNKNOWN when an independent package is the only scoped dependency", () => {
		const res = analyzeCompatibility({ name: "x", dependencies: { "@deepseek-ai/schemastery": "^3.18.1" } }, DEFAULT_BASELINE);
		expect(res.status).toBe("UNKNOWN");
		expect(res.verdicts).toEqual([]);
		expect(res.findings.some((finding) => finding.code === "NO_DSH_CONSTRAINT")).toBe(true);
		expect(classifyConstraint("@deepseek-ai/schemastery", "^3.18.1", DEFAULT_BASELINE).status).toBe("UNKNOWN");
		expect(classifyConstraint("@deepseek-ai/dsh-storage", "^0.0.1-rc.1", DEFAULT_BASELINE).status).toBe("UNKNOWN");
	});

	it("does not select a baseline by package-name prefix or substring", () => {
		const v = classifyConstraint("@deepseek-ai/cordis-adapter", "^0.1.0-rc.6", DEFAULT_BASELINE);
		expect(v.status).toBe("UNKNOWN");
		expect(v.reason).toContain("no baseline configured");
	});

	it("does not let development-only constraints affect runtime compatibility", () => {
		const res = analyzeCompatibility({ name: "x", devDependencies: { "@deepseek-ai/cordis": "^2.0.0" } }, DEFAULT_BASELINE);
		expect(res.status).toBe("UNKNOWN");
		expect(res.verdicts).toEqual([]);
	});
});

describe("security", () => {
	it("detects install scripts and missing lockfile", () => {
		const pkg = dshBundlePackage({ scripts: { prepare: "tsc", postinstall: "node setup.js" } });
		const snap = snapshotFor(pkg).files.filter((f) => f.path !== "pnpm-lock.yaml");
		const res = analyzeSecurity(pkg, snap);
		expect(res.installScripts).toContain("prepare");
		expect(res.installScripts).toContain("postinstall");
		expect(res.findings.some((f) => f.code === "NO_LOCKFILE")).toBe(true);
		expect(res.status).toBe("REVIEW");
	});
});

describe("maintenance", () => {
	it("marks archived repos", () => {
		const res = analyzeMaintenance({ archived: true, disabled: false, stars: 0, forks: 0 }, 0);
		expect(res.status).toBe("ARCHIVED");
	});

	it("marks long-inactive repos", () => {
		const res = analyzeMaintenance(
			{ archived: false, disabled: false, lastPushAt: "2020-01-01T00:00:00Z", stars: 1, forks: 0 },
			Date.parse("2026-08-01T00:00:00Z"),
		);
		expect(res.status).toBe("INACTIVE");
	});
});

describe("baseline", () => {
	it("resolves versions from a fetcher and falls back when missing", async () => {
		const b = await computeBaseline(async (pkg) => (pkg === "@deepseek-ai/cordis" ? "0.2.0" : null));
		expect(b.cordisVersion).toBe("0.2.0");
		expect(b.dshVersion).toBe(DEFAULT_BASELINE.dshVersion);
		expect(b.checkedAt).toBeTruthy();
	});
});

describe("scanRepository", () => {
	it("uses the provided compatibility baseline", () => {
		const pkg = dshBundlePackage({ dependencies: { "@deepseek-ai/cordis": "^2.0.0" } });
		const result = scanRepository({
			snapshot: snapshotFor(pkg),
			maintenance: { archived: false, disabled: false, stars: 0, forks: 0 },
			baseline: { dshVersion: "2.0.0", cordisVersion: "2.0.0", checkedAt: "2026-08-16T00:00:00.000Z" },
		});
		expect(result.compatibilityStatus).toBe("COMPATIBLE");
	});

	it("persists the compatibility baseline and verdicts in metadata", () => {
		const result = scanRepository({
			snapshot: snapshotFor(dshBundlePackage({ dependencies: { "@deepseek-ai/cordis": "^4.0.0" } })),
			maintenance: { archived: false, disabled: false, stars: 0, forks: 0 },
			baseline: { dshVersion: "0.1.0-rc.6", cordisVersion: "4.0.1", checkedAt: "2026-08-16T00:00:00.000Z" },
		});
		expect(result.metadata.compatibilityBaseline).toEqual({ dshVersion: "0.1.0-rc.6", cordisVersion: "4.0.1", checkedAt: "2026-08-16T00:00:00.000Z" });
		expect(result.metadata.compatibilityVerdicts?.some((v) => v.packageName === "@deepseek-ai/cordis" && v.constraint === "^4.0.0")).toBe(true);
	});

	it("attaches the matched source line as evidence for security signals", () => {
		const snap = snapshotFor(dshBundlePackage());
		snap.files = [...snap.files, { path: "src/installer.js", content: "const { execSync } = require('child_process'); execSync('echo hi');" }];
		const result = scanRepository({ snapshot: snap, maintenance: { archived: false, disabled: false, stars: 0, forks: 0 } });
		const shell = result.findings.find((f) => f.code === "SHELL_EXECUTION");
		expect(shell).toBeDefined();
		expect(String(shell?.evidence?.match)).toContain("execSync");
	});

	it("classifies a standard DSH bundle as FORMAT_VERIFIED", () => {
		const result = scanRepository({
			snapshot: snapshotFor(dshBundlePackage()),
			maintenance: { archived: false, disabled: false, lastPushAt: "2026-08-01T00:00:00Z", stars: 10, forks: 2 },
		});
		expect(result.verificationStatus).toBe("FORMAT_VERIFIED");
		expect(result.compatibilityStatus).toBe("COMPATIBLE");
		expect(result.securityStatus).toBe("REVIEW");
		expect(result.metadata.packageName).toBe("my-plugin");
		expect(result.metadata.dshBundlePatch).toBe("cordis.patch.yml");
	});

	it("classifies a repo with no DSH signals as a visible NON_PLUGIN candidate", () => {
		const result = scanRepository({
			snapshot: snapshotFor({ name: "not-a-plugin", version: "1.0.0" }),
			maintenance: { archived: false, disabled: false, stars: 0, forks: 0 },
		});
		expect(result.verificationStatus).toBe("CANDIDATE");
		expect(result.metadata.pluginTypes).toEqual(["NON_PLUGIN"]);
		expect(result.compatibilityStatus).toBe("UNKNOWN");
		expect(result.securityStatus).toBe("UNKNOWN");
		expect(result.riskLevel).toBe("UNKNOWN");
	});

	it("classifies a cordis-only repo as DETECTED", () => {
		const pkg = { name: "cordis-only", dependencies: { "@deepseek-ai/cordis": "^0.1.0" } };
		const result = scanRepository({
			snapshot: snapshotFor(pkg),
			maintenance: { archived: false, disabled: false, stars: 0, forks: 0 },
		});
		expect(result.verificationStatus).toBe("DETECTED");
	});

	it("keeps a development-only Cordis consumer as a non-plugin candidate", () => {
		const pkg = { name: "cordis-build-tool", devDependencies: { "@deepseek-ai/cordis": "^4.0.0" } };
		const result = scanRepository({
			snapshot: snapshotFor(pkg),
			maintenance: { archived: false, disabled: false, stars: 0, forks: 0 },
		});
		expect(result.verificationStatus).toBe("CANDIDATE");
		expect(result.compatibilityStatus).toBe("UNKNOWN");
		expect(result.metadata.pluginTypes).toEqual(["NON_PLUGIN"]);
	});

	it("does not turn compatibility failures into security risk", () => {
		const pkg = dshBundlePackage({ scripts: {}, dependencies: { "@deepseek-ai/cordis": "^2.0.0" } });
		const result = scanRepository({
			snapshot: snapshotFor(pkg),
			maintenance: { archived: false, disabled: false, stars: 0, forks: 0 },
		});
		expect(result.compatibilityStatus).toBe("INCOMPATIBLE");
		expect(result.securityStatus).toBe("PASSED");
		expect(result.riskLevel).toBe("LOW");
	});

	it("keeps real high-severity security signals as HIGH risk", () => {
		const pkg = dshBundlePackage({ scripts: {} });
		const snap = snapshotFor(pkg, [{ path: "src/runtime.js", content: "const fn = new Function('return 1'); fn();" }]);
		const result = scanRepository({
			snapshot: snap,
			maintenance: { archived: false, disabled: false, stars: 0, forks: 0 },
		});
		expect(result.securityStatus).toBe("REVIEW");
		expect(result.riskLevel).toBe("HIGH");
	});

	it("records a MANIFEST_INVALID finding when package.json is missing", () => {
		const result = scanRepository({
			snapshot: { owner: "a", repo: "b", defaultBranch: "main", commitSha: "x", files: [] },
			maintenance: { archived: false, disabled: false, stars: 0, forks: 0 },
		});
		expect(result.verificationStatus).toBe("CANDIDATE");
		expect(result.findings.some((f) => f.code === "MANIFEST_INVALID")).toBe(true);
		expect(result.metadata.pluginTypes).toEqual(["NON_PLUGIN"]);
		expect(result.riskLevel).toBe("UNKNOWN");
	});
});
