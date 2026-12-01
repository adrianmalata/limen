// src/project/owner-files.ts: the owner files of gate 2 §2 and D-181 (6) as one predicate, and the named owner paths.
import assert from "node:assert/strict";
import { test } from "node:test";
import { isOwnerPath, NAMED_OWNER_PATHS } from "../../src/project/owner-files.ts";

test("every path under .agents/limen/ and .claude/ is an owner path, and so is each of the two folders itself", () => {
	const held = [
		".agents/limen/limits.json",
		".agents/limen/routes.json",
		".agents/limen/styleguide.md",
		".agents/limen/reviewer.md",
		".agents/limen/deep/inner.json",
		".claude/settings.json",
		".claude/settings.local.json",
		".claude/agents/helper.md",
		// A link or a submodule in a folder's place would put another tree under its paths.
		".agents/limen",
		".claude",
	];
	assert.deepEqual(
		held.filter((path) => !isOwnerPath(path)),
		[],
	);
});

// R-054, Decision 4: a link or a submodule at a folder on the way to an owner path would put a branch's own tree under
// it in a project that has removed the files below.
test("each folder on the way to a root owner file or an owner folder is an owner path when it is the whole path", () => {
	assert.deepEqual(
		[".agents", "spec", "spec/other.md", "spec/features", ".agentsx", "specs", "docs"].map(isOwnerPath),
		[true, true, false, false, false, false, false],
	);
});

test("AGENTS.md and spec/vision.md are owner paths only at the repository's root", () => {
	assert.deepEqual(
		["AGENTS.md", "spec/vision.md", "src/AGENTS.md", "docs/spec/vision.md", "spec/vision.md.old"].map(isOwnerPath),
		[true, true, false, false, false],
	);
});

test("CLAUDE.md and CLAUDE.local.md are owner paths at any depth", () => {
	const held = ["CLAUDE.md", "CLAUDE.local.md", "src/CLAUDE.md", "src/CLAUDE.local.md", "a/b/c/CLAUDE.md"];
	assert.deepEqual(
		held.filter((path) => !isOwnerPath(path)),
		[],
	);
});

test("docs/, spec/build.md, a ticket, a nested AGENTS.md and a folder whose name only starts like an owner folder are no owner paths", () => {
	const free = [
		"docs/setup.md",
		"docs/CLAUDE.md.txt",
		"spec/build.md",
		"spec/features/active/F001-demo/ticket.md",
		"src/AGENTS.md",
		".agents/limenx",
		".agents/limenx/limits.json",
		".agents/other.md",
		".claudex/settings.json",
		"NOTCLAUDE.md",
		"README.md",
	];
	assert.deepEqual(free.filter(isOwnerPath), []);
});

test("every named owner path is an owner path, and the names are the files gate 2 §2 names, CLAUDE.md and the folder .claude", () => {
	assert.deepEqual(
		[NAMED_OWNER_PATHS.filter((path) => !isOwnerPath(path)), [...NAMED_OWNER_PATHS].sort()],
		[
			[],
			[
				".agents/limen/limits.json",
				".agents/limen/routes.json",
				".agents/limen/styleguide.md",
				".claude",
				"AGENTS.md",
				"CLAUDE.md",
				"spec/vision.md",
			],
		],
	);
});
