import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Lives at .agents/update-skills.mjs. Vendors shared agent skills into .agents/skills/.
// Config: `agentSkills` in package.json, else .agents/skills.json (non-Node repos).
const REPO_SLUG = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const GIT_REF = /^[A-Za-z0-9_./-]+$/;
const SKILL_NAME = /^[a-z0-9][a-z0-9-]*$/;

const isValidSkillName = (name) => typeof name === "string" && SKILL_NAME.test(name);

const loadConfig = (root) => {
	const pkgPath = join(root, "package.json");
	if (existsSync(pkgPath)) {
		const pkgConfig = JSON.parse(readFileSync(pkgPath, "utf8")).agentSkills;
		if (pkgConfig !== undefined) return pkgConfig;
	}

	const skillsJsonPath = join(root, ".agents", "skills.json");
	if (existsSync(skillsJsonPath)) return JSON.parse(readFileSync(skillsJsonPath, "utf8"));

	throw new Error(`Missing agentSkills in ${pkgPath} or ${skillsJsonPath}`);
};

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const { source, ref, skills } = loadConfig(root);

if (typeof source !== "string" || !REPO_SLUG.test(source)) {
	throw new Error(`Invalid agentSkills.source: ${source}`);
}
if (typeof ref !== "string" || !GIT_REF.test(ref) || ref.startsWith("-")) {
	throw new Error(`Invalid agentSkills.ref: ${ref}`);
}
if (!Array.isArray(skills) || skills.some((name) => !isValidSkillName(name))) {
	throw new Error(`Invalid agentSkills.skills: ${JSON.stringify(skills)}`);
}

const destRoot = join(root, ".agents", "skills");
mkdirSync(destRoot, { recursive: true });
const wanted = new Set(skills);

for (const name of skills) {
	const dest = join(destRoot, name);
	if (existsSync(dest) && !existsSync(join(dest, ".vendored"))) {
		throw new Error(`Refusing to overwrite repo-owned skill ${dest} (missing .vendored marker)`);
	}
}

if (skills.length > 0) {
	const tmp = mkdtempSync(join(tmpdir(), "agent-skills-"));
	try {
		execFileSync("git", [
			"clone",
			"--depth",
			"1",
			"--filter=blob:none",
			"--sparse",
			"--branch",
			ref,
			`https://github.com/${source}.git`,
			tmp,
		]);
		execFileSync("git", ["-C", tmp, "sparse-checkout", "set", ...skills.map((name) => `skills/${name}`)]);

		for (const name of skills) {
			const skillMd = join(tmp, "skills", name, "SKILL.md");
			if (!existsSync(skillMd)) throw new Error(`Missing SKILL.md for ${name} in ${source}@${ref}`);
		}

		for (const name of skills) {
			const src = join(tmp, "skills", name);
			const dest = join(destRoot, name);
			rmSync(dest, { recursive: true, force: true });
			cpSync(src, dest, { recursive: true, dereference: true });
			writeFileSync(join(dest, ".vendored"), "");
		}
	} finally {
		rmSync(tmp, { recursive: true, force: true });
	}
}

// Drop vendored skills no longer listed; repo-owned skills (no .vendored marker) are never touched.
for (const entry of readdirSync(destRoot, { withFileTypes: true })) {
	if (!entry.isDirectory() || wanted.has(entry.name)) continue;
	const dir = join(destRoot, entry.name);
	if (existsSync(join(dir, ".vendored"))) rmSync(dir, { recursive: true, force: true });
}
