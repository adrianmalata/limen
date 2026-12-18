// src/project/modules.ts: the six modules, the switch of each in a project's published copy, and the refusal of a
// module that is off.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { LimenError } from "../../src/outcome.ts";
import { PROJECT_LIMITS } from "../../src/project/limits.ts";
import { MODULES, moduleOn, requireModule } from "../../src/project/modules.ts";
import { copyLayout } from "../../src/project/published-copy.ts";
import { GROUPS } from "../../src/registry.ts";
import { ENGINE_ROLES, JOB_ROLES } from "../../src/runtime/roles.ts";
import { snapshot } from "../snapshot.ts";
import { moduleRequest, republish, switchModules, testCopyRoot } from "../test-project.ts";

const PACKAGE = fileURLToPath(new URL("../..", import.meta.url));

/**
 * A Git repository with one commit in the OS temporary folder, with `modules` switched on in its checkout's limits
 * file, and no published copy; removed after `t`.
 */
async function checkout(t: TestContext, modules?: Parameters<typeof switchModules>[1]): Promise<string> {
	const root = await realpath(await mkdtemp(join(tmpdir(), "limen-modules-")));
	t.after(() => rm(root, { recursive: true, force: true }));
	execFileSync("git", ["init", "-q", root]);
	const identity = ["-c", "user.name=limen-tests", "-c", "user.email=limen-tests@example.invalid"];
	execFileSync("git", ["-C", root, ...identity, "commit", "-q", "--allow-empty", "-m", "init"]);
	if (modules !== undefined) {
		await switchModules(root, modules);
	}
	return root;
}

/** A repository as `checkout` makes it, with its published copy of the same files in the test's folder of copies. */
async function project(t: TestContext, modules?: Parameters<typeof switchModules>[1]): Promise<string> {
	const root = await checkout(t, modules);
	await republish(root, await testCopyRoot(t));
	return root;
}

/** The error `read` throws, which must be Limen's. */
function thrown(read: () => unknown): LimenError {
	try {
		read();
	} catch (error) {
		assert.ok(error instanceof LimenError, String(error));
		return error;
	}
	assert.fail("the read returned");
}

// T-18: a module's switch is its command word, so every module the help lists has one.
test("every group the registry marks as a module is one of the six modules, by its command word", () => {
	const modules = GROUPS.flatMap((group) => ("module" in group ? [group.object] : []));
	assert.ok(modules.length > 0, "the registry marks no module");
	assert.deepEqual(
		modules.filter((name) => !MODULES.some((known) => known === name)),
		[],
	);
});

// A module's role is reachable only with its switch on, so each one an engine runs names a role the package ships; a
// group's land job runs no engine, so its role has no template (R-205).
test("every role of the role table that belongs to a module and that an engine runs has its template in templates/", () => {
	const roles = JOB_ROLES.filter((role) => role.module !== undefined);
	assert.deepEqual(
		roles.map((role) => [role.name, role.module]),
		[
			["judge", "research"],
			["researcher", "research"],
			["quality", "quality"],
			["team", "group"],
			["group-member", "group"],
			["group-land", "group"],
		],
	);
	assert.deepEqual(
		roles
			.filter((role) => ENGINE_ROLES.includes(role) && !existsSync(join(PACKAGE, "templates", `${role.name}.md`)))
			.map((role) => role.name),
		[],
	);
});

test("a module is on exactly when the project's limits file sets it true", async (t) => {
	const [none, some] = await Promise.all([project(t), project(t, ["group", "quality"])]);
	assert.deepEqual(
		[MODULES.filter((name) => moduleOn(none, name)), MODULES.filter((name) => moduleOn(some, name))],
		[[], ["group", "quality"]],
	);
});

// A-011 (a), T-03: a job can write the checkout, so a switch read there would be a module the job switched on itself.
test("A-011: a module is on exactly when the published copy's limits file sets it true, whatever the checkout's file says", async (t) => {
	const root = await project(t, ["group"]);
	await switchModules(root, ["github", "picture"]);
	assert.deepEqual(
		MODULES.filter((name) => moduleOn(root, name)),
		["group"],
	);
});

// G1.10, T-03: no command switches a module on before the owner channel, so the refusal names the copy's file, the
// field, and the owner channel's land-owner, through which the owner changes it (R-137 Change 3), and its `next` is the
// ready request the coordinator asks the owner with (T-21 (1), R-068 Change 10).
test("MODULE_OFF: requireModule of a module that is off refuses with the copy's file, the field and land-owner, the ready request in next, and writes nothing", async (t) => {
	const root = await project(t, ["github"]);
	const { link } = copyLayout(root, await testCopyRoot(t));
	const before = snapshot(root);
	assert.throws(() => requireModule(root, "group"), {
		constructor: LimenError,
		class: "refused",
		code: "MODULE_OFF",
		next: moduleRequest("group"),
		message:
			`the group module is off in this project; the owner switches it on in ${join(link, PROJECT_LIMITS)}` +
			` ("modules": {"group": true}) through the owner channel's land-owner`,
	});
	assert.deepEqual(snapshot(root), before);
	assert.equal(requireModule(root, "github"), undefined);
});

// D-181 (3): no reader falls back to the checkout, so a project with no copy has no switch on, and its module's command
// ends as a prompt's reader does, with exit code 4 naming the copy, never MODULE_OFF.
test("NO_PUBLISHED_COPY: requireModule in a project with no published copy ends with exit code 4 naming the copy, though its checkout switches the module on", async (t) => {
	const root = await checkout(t, ["group"]);
	const { link } = copyLayout(root, await testCopyRoot(t));
	const error = thrown(() => requireModule(root, "group"));
	assert.deepEqual(
		[error.class, error.code, error.message.includes(`${link} is missing`)],
		["environment", "NO_PUBLISHED_COPY", true],
	);
});
