// src/project/routes.ts: the route of each role, its provider, model, reasoning level and time limit, and of each team
// of a group, from the routes file of a project's published copy, the only place that sets one (A-030, T-03, R-208).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { LimenError } from "../../src/outcome.ts";
import { ownerRequest } from "../../src/owner/request.ts";
import { copyLayout, promptRoot } from "../../src/project/published-copy.ts";
import {
	CUT_ROUTE,
	coordinatorRoute,
	copyResearchRoutes,
	ignoredRoutes,
	jobRoute,
	PROJECT_ROUTES,
	ROUTE_KEYS,
	ROUTE_ROLES,
	routesFile,
	teamRoutes,
} from "../../src/project/routes.ts";
import { codeOf } from "../../src/system-error.ts";
import { withEnvironment } from "../environment.ts";
import { republish, testCopyRoot } from "../test-project.ts";

/** A full routes file: the coordinator's route, and each job role's with its time limit. */
const FULL = {
	coordinator: { provider: "pi-claude", model: "claude-opus-5-5", thinking: "high" },
	worker: { provider: "pi-claude", model: "claude-opus-5-5", thinking: "high", timeout: "90m" },
	reviewer: { provider: "openai-codex", model: "gpt-6.1-sol", thinking: "xhigh", timeout: "60m" },
	researcher: { provider: "pi-claude", model: "claude-opus-5-5", thinking: "medium", timeout: "45m" },
	judge: { provider: "openai-codex", model: "gpt-6.1-sol", thinking: "high", timeout: "45m" },
	quality: { provider: "pi-claude", model: "claude-sonnet-5", thinking: "low", timeout: "15m" },
} as const;
/** The job roles of the file, each with its route of `FULL`. */
const JOB_ROLES = ["worker", "reviewer", "researcher", "judge", "quality"] as const;
/** The fields of a job role's entry, in the order the file names them. */
const JOB_FIELDS = ["provider", "model", "thinking", "timeout"] as const;

/** A project folder in the OS temporary folder whose checkout's routes file holds `text`; none when it is undefined. */
async function checkout(t: TestContext, text?: string): Promise<string> {
	const root = await realpath(await mkdtemp(join(tmpdir(), "limen-routes-")));
	t.after(() => rm(root, { recursive: true, force: true }));
	await mkdir(join(root, ".agents/limen"), { recursive: true });
	if (text !== undefined) {
		await writeFile(join(root, PROJECT_ROUTES), text);
	}
	return root;
}

/** A project as `checkout` makes it, with its published copy of the same files in the test's folder of copies. */
async function project(t: TestContext, text?: string): Promise<string> {
	const root = await checkout(t, text);
	await republish(root, await testCopyRoot(t));
	return root;
}

/** A project as `project` makes it, whose routes file in the checkout and in the copy is a folder, which no read takes. */
async function unreadable(t: TestContext): Promise<string> {
	const root = await checkout(t);
	await mkdir(join(root, PROJECT_ROUTES));
	await republish(root, await testCopyRoot(t));
	return root;
}

/** The message of the error that reading the file at `path` fails with, the reason a refusal names. */
function readFailure(path: string): string {
	try {
		readFileSync(path, "utf8");
	} catch (error) {
		return error instanceof Error ? error.message : String(error);
	}
	assert.fail(`${path} was read`);
}

/** `FULL` with `change` applied to a copy of it, as the text of a routes file. */
function fullWith(change: (routes: Record<string, Record<string, unknown>>) => void = () => {}): string {
	const routes: Record<string, Record<string, unknown>> = structuredClone(FULL);
	change(routes);
	return `${JSON.stringify(routes)}\n`;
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

test("a full routes file gives each job role its provider, model, reasoning level and time limit, and the coordinator its route", async (t) => {
	const root = await project(t, fullWith());
	const minutes = (value: string) => Number(value.replace("m", "")) * 60_000;
	assert.deepEqual(
		{
			coordinator: coordinatorRoute(root),
			...Object.fromEntries(JOB_ROLES.map((role) => [role, jobRoute(root, role)])),
		},
		{
			coordinator: FULL.coordinator,
			...Object.fromEntries(JOB_ROLES.map((role) => [role, { ...FULL[role], timeout: minutes(FULL[role].timeout) }])),
		},
	);
	assert.deepEqual(ignoredRoutes(root), []);
});

test("ROUTE_MISSING: a project whose published copy holds no routes file refuses a worker's route with exit code 4, naming the copy's file and the role", async (t) => {
	const root = await project(t);
	const error = thrown(() => jobRoute(root, "worker"));
	assert.deepEqual(
		[error.class, error.code, error.next, error.message],
		[
			"environment",
			"ROUTE_MISSING",
			// T-21 (1), R-068 Change 10: the owner's change of the file, as a ready request the coordinator asks.
			ownerRequest({
				need: "the worker entry (provider, model, thinking and timeout) set in .agents/limen/routes.json",
				without: "no worker job of this project starts",
				question: "Which route do you set for the worker: the worker entry (provider, model, thinking and timeout)?",
			}),
			`${routesFile(root)} does not exist; every worker start refuses until the owner sets worker's provider, model, thinking and timeout in that file through the owner channel's land-owner`,
		],
	);
});

test("ROUTE_MISSING: a routes file that is no JSON object refuses each role's route naming the file", async (t) => {
	const root = await project(t, '["worker"]\n');
	const error = thrown(() => jobRoute(root, "reviewer"));
	assert.deepEqual(
		[error.code, error.message],
		[
			"ROUTE_MISSING",
			`${routesFile(root)}: expected an object, got ["worker"]; every reviewer start refuses until the owner sets reviewer's provider, model, thinking and timeout in that file through the owner channel's land-owner`,
		],
	);
});

// Decision 2: a start reads only its role's entry, so a missing role refuses that role's starts alone.
test("ROUTE_MISSING: a routes file without one job role refuses that role's route naming the file and the role, and gives every other role its route", async (t) => {
	for (const role of JOB_ROLES) {
		const root = await project(
			t,
			fullWith((routes) => {
				delete routes[role];
			}),
		);
		const error = thrown(() => jobRoute(root, role));
		const others = JOB_ROLES.filter((other) => other !== role).map((other) => jobRoute(root, other).model);
		assert.deepEqual(
			[error.code, error.message, others, coordinatorRoute(root).model],
			[
				"ROUTE_MISSING",
				`${routesFile(root)} has no ${role} entry; every ${role} start refuses until the owner sets ${role}'s provider, model, thinking and timeout in that file through the owner channel's land-owner`,
				JOB_ROLES.filter((other) => other !== role).map((other) => FULL[other].model),
				FULL.coordinator.model,
			],
			role,
		);
	}
});

test("ROUTE_MISSING: each missing field of a job role's entry refuses that role's route naming the file, the role and the field", async (t) => {
	for (const field of JOB_FIELDS) {
		const root = await project(
			t,
			fullWith((routes) => {
				delete routes.worker?.[field];
			}),
		);
		const error = thrown(() => jobRoute(root, "worker"));
		assert.deepEqual(
			[error.code, error.message.startsWith(`${routesFile(root)}: worker.${field}: expected `)],
			["ROUTE_MISSING", true],
			error.message,
		);
		assert.ok(
			error.message.endsWith(
				`, got nothing; every worker start refuses until the owner sets worker.${field} in that file through the owner channel's land-owner`,
			),
			error.message,
		);
	}
});

test("ROUTE_MISSING: a field of a job role that is not one word, or a time limit not in the --timeout form, refuses naming the field and the value", async (t) => {
	const root = await project(
		t,
		fullWith((routes) => {
			Object.assign(routes.reviewer ?? {}, { model: "two words" });
			Object.assign(routes.quality ?? {}, { timeout: "20 minutes" });
		}),
	);
	assert.deepEqual(
		[thrown(() => jobRoute(root, "reviewer")).message, thrown(() => jobRoute(root, "quality")).message],
		[
			`${routesFile(root)}: reviewer.model: expected one word, got "two words"; every reviewer start refuses until the owner sets reviewer.model in that file through the owner channel's land-owner`,
			`${routesFile(root)}: quality.timeout: expected a duration such as 90s, 20m or 2h, got "20 minutes"; every quality start refuses until the owner sets quality.timeout in that file through the owner channel's land-owner`,
		],
	);
});

// R-165 Change 4: no start reads the cut spec role's route, so a project's routes file that still holds it names it
// to the coordinator as an ignored entry until the owner removes it through the owner channel. Its key is the one an
// older Limen wrote (`CUT_ROUTE`).
test("the cut spec role's route is ignored and named, and that role has no route of its own", async (t) => {
	const root = await project(
		t,
		fullWith((routes) => {
			routes[CUT_ROUTE] = { provider: "pi-claude", model: "claude-opus-5-5", thinking: "medium", timeout: "15m" };
		}),
	);
	assert.deepEqual(
		{
			roles: ROUTE_ROLES.map(String).includes(CUT_ROUTE),
			ignored: ignoredRoutes(root).map(({ field }) => field),
			cut: thrown(() => jobRoute(root, CUT_ROUTE)).code,
		},
		{ roles: false, ignored: [CUT_ROUTE], cut: "ROUTE_MISSING" },
	);
});

// Change 5: the coordinator's start tool turns this refusal into its own, with the same code (seat/coordinator.ts).
test("COORDINATOR_ROUTE: a routes file without the coordinator's thinking refuses the coordinator's route naming the file and the field", async (t) => {
	const root = await project(
		t,
		fullWith((routes) => {
			delete routes.coordinator?.thinking;
		}),
	);
	const error = thrown(() => coordinatorRoute(root));
	assert.deepEqual(
		[error.class, error.code, error.message],
		[
			"environment",
			"COORDINATOR_ROUTE",
			`${routesFile(root)}: coordinator.thinking: expected one word, got nothing; every coordinator start refuses until the owner sets coordinator.thinking in that file through the owner channel's land-owner`,
		],
	);
});

test("a role outside the file, such as a group's team, has no route of its own, and the refusal says a group gives it", async (t) => {
	const root = await project(t, fullWith());
	const error = thrown(() => jobRoute(root, "group-member"));
	assert.deepEqual(
		[error.code, error.message],
		[
			"ROUTE_MISSING",
			`${routesFile(root)} holds no route for the role group-member: only a group starts a job of that role, on its team's route`,
		],
	);
});

// Change 1: an unknown key or field is ignored on its own, and the coordinator's context message names it.
test("an unknown role and an unknown field of an entry are ignored and named, and every route reads as it would without them", async (t) => {
	const root = await project(
		t,
		fullWith((routes) => {
			routes.scout = { model: "m" };
			Object.assign(routes.worker ?? {}, { engine: "pi" });
			Object.assign(routes.coordinator ?? {}, { timeout: "90m" });
		}),
	);
	assert.deepEqual(
		{
			ignored: ignoredRoutes(root).map(({ code, file, field, message }) => ({ code, file, field, message })),
			worker: jobRoute(root, "worker"),
			coordinator: coordinatorRoute(root),
		},
		{
			ignored: [
				{
					code: "BAD_DATA",
					file: PROJECT_ROUTES,
					field: "coordinator.timeout",
					message:
						`${PROJECT_ROUTES}: coordinator.timeout: expected one of the fields provider, model or thinking,` +
						' got "90m"',
				},
				{
					code: "BAD_DATA",
					file: PROJECT_ROUTES,
					field: "worker.engine",
					message:
						`${PROJECT_ROUTES}: worker.engine: expected one of the fields provider, model, thinking or timeout,` +
						' got "pi"',
				},
				{
					code: "BAD_DATA",
					file: PROJECT_ROUTES,
					field: "scout",
					message:
						`${PROJECT_ROUTES}: scout: expected one of the roles ${ROUTE_KEYS.slice(0, -1).join(", ")}` +
						` or ${ROUTE_KEYS.at(-1)}, got {"model":"m"}`,
				},
			],
			worker: { ...FULL.worker, timeout: 90 * 60_000 },
			coordinator: FULL.coordinator,
		},
	);
});

test("a routes file that is missing or no JSON object names no ignored entry, since every start of a role refuses on it", async (t) => {
	const [missing, array] = await Promise.all([project(t), project(t, "[]\n")]);
	assert.deepEqual([ignoredRoutes(missing), ignoredRoutes(array)], [[], []]);
});

// T-01, R-152 Decision 9: only nothing at the path is an expected absence; a file the read fails on gives no role an
// entry, so its refusal names the file and the reason and no role, as the limits file's does (src/project/limits.ts).
test("ROUTE_MISSING: a routes file that cannot be read, a folder at its path, refuses a job's route and the coordinator's context message alike, naming the file and the reason and no role", async (t) => {
	const root = await unreadable(t);
	const file = routesFile(root);
	const refusal = (error: LimenError) => [error.class, error.code, error.next, error.message];
	const expected = [
		"environment",
		"ROUTE_MISSING",
		ownerRequest({
			need: `.agents/limen/routes.json readable in the published copy (${readFailure(file)})`,
			without: "no job of this project starts",
			question: "Do you fix .agents/limen/routes.json through the owner channel?",
		}),
		`${file} cannot be read: ${readFailure(file)}; the owner changes it through the owner channel's land-owner`,
	];
	assert.deepEqual(
		{
			worker: refusal(thrown(() => jobRoute(root, "worker"))),
			reviewer: refusal(thrown(() => jobRoute(root, "reviewer"))),
			ignored: refusal(thrown(() => ignoredRoutes(root))),
		},
		{ worker: expected, reviewer: expected, ignored: expected },
	);
});

// R-152 Decision 9: the coordinator's start tool refuses an unreadable file as a job's start does, with its own code.
test("COORDINATOR_ROUTE: a routes file that cannot be read, a folder at its path, refuses the coordinator's route naming the file and the reason and no role", async (t) => {
	const root = await unreadable(t);
	const file = routesFile(root);
	const error = thrown(() => coordinatorRoute(root));
	assert.deepEqual(
		[error.class, error.code, error.message],
		[
			"environment",
			"COORDINATOR_ROUTE",
			`${file} cannot be read: ${readFailure(file)}; the owner changes it through the owner channel's land-owner`,
		],
	);
});

// N12, R-225 Decision 3: the coordinator's start tool tells a file it cannot read by the read's system error, never by
// the message's words, so both codes keep that error as their cause.
test("the refusal of a routes file that cannot be read keeps the read's system error as its cause, for a job's route and for the coordinator's", async (t) => {
	const root = await unreadable(t);
	const causes = [thrown(() => jobRoute(root, "worker")), thrown(() => coordinatorRoute(root))].map((error) => [
		error.code,
		codeOf(error.cause),
	]);
	assert.deepEqual(causes, [
		["ROUTE_MISSING", "EISDIR"],
		["COORDINATOR_ROUTE", "EISDIR"],
	]);
});

/** A team list of three routes, team-1's first: a Sol and two Opus, as a group of draft, critique and final runs. */
const TEAMS = [
	{ provider: "openai-codex", model: "gpt-6.1-sol", thinking: "high" },
	{ provider: "pi-claude", model: "claude-opus-5-5", thinking: "high" },
	{ provider: "pi-claude", model: "claude-opus-5-5", thinking: "xhigh" },
] as const;

/** `FULL` with the key `team` holding `list`, as the text of a routes file. */
function withTeams(list: unknown): string {
	return `${JSON.stringify({ ...FULL, team: list })}\n`;
}

/** The ready request of the owner that a refusal of the team list names in `next`, for `what` of it (T-21 (1)). */
function teamRequest(what: string): string {
	return ownerRequest({
		need: `${what} set in .agents/limen/routes.json`,
		without: "no group of this project starts",
		question: `Which route do you set for ${what}?`,
	});
}

/** The whole team list as a refusal and its request name it. */
const TEAM_LIST = "the team list, one route of provider, model and thinking per team";

// R-208 Change 1, D-254 (2): a group's teams are the entries of one key's list, in order, each with no time limit, since
// a team's job runs on the group's deadline (Decision 1); an unknown field of an entry is ignored and named.
test("the team key gives a group's teams their routes in the list's order, each provider, model and reasoning level, and an unknown field of an entry is ignored and named", async (t) => {
	const root = await project(t, withTeams([TEAMS[0], { ...TEAMS[1], timeout: "90m" }, TEAMS[2]]));
	const why = `${PROJECT_ROUTES}: team.1.timeout: expected one of the fields provider, model or thinking, got "90m"`;
	assert.deepEqual(
		{
			teams: teamRoutes(root),
			ignored: ignoredRoutes(root).map(({ field, message }) => ({ field, message })),
			worker: jobRoute(root, "worker").model,
		},
		{
			teams: TEAMS,
			ignored: [{ field: "team.1.timeout", message: why }],
			worker: FULL.worker.model,
		},
	);
});

// R-208 Change 1, A-030: no default route stands in for a team list the file lacks, so a start refuses and names the
// file, the field and the owner's request, as a role's missing entry does.
test("ROUTE_MISSING: a routes file with no team key, or a team key that is no list or an empty list, refuses the teams' routes with exit code 4, naming the file and the list", async (t) => {
	const [none, object, empty] = await Promise.all([
		project(t, fullWith()),
		project(t, withTeams({ model: "m" })),
		project(t, withTeams([])),
	]);
	const refusal = (root: string) => {
		const error = thrown(() => teamRoutes(root));
		return [error.class, error.code, error.next, error.message];
	};
	const tail = `; every group start refuses until the owner sets ${TEAM_LIST} in that file through the owner channel's land-owner`;
	assert.deepEqual(
		[refusal(none), refusal(object), refusal(empty)],
		[
			["environment", "ROUTE_MISSING", teamRequest(TEAM_LIST), `${routesFile(none)} has no team list${tail}`],
			[
				"environment",
				"ROUTE_MISSING",
				teamRequest(TEAM_LIST),
				`${routesFile(object)}: team: expected an array, got {"model":"m"}${tail}`,
			],
			["environment", "ROUTE_MISSING", teamRequest(TEAM_LIST), `${routesFile(empty)} holds an empty team list${tail}`],
		],
	);
});

// R-208 Change 1: one reader takes each entry of a list (T-25), so an entry with a missing or bad field refuses naming
// that entry's field, and an entry that is no object names the entry.
test("ROUTE_MISSING: a team entry that is no object, or lacks a field, or holds one that is not one word, refuses naming the file and that entry's field", async (t) => {
	const [text, missing, words] = await Promise.all([
		project(t, withTeams([TEAMS[0], "opus"])),
		project(t, withTeams([TEAMS[0], TEAMS[1], { provider: "pi-claude", model: "claude-opus-5-5" }])),
		project(t, withTeams([{ ...TEAMS[0], model: "two words" }])),
	]);
	const refusal = (root: string) => {
		const error = thrown(() => teamRoutes(root));
		return [error.code, error.next, error.message];
	};
	const tail = (field: string) =>
		`; every group start refuses until the owner sets ${field} in that file through the owner channel's land-owner`;
	assert.deepEqual(
		[refusal(text), refusal(missing), refusal(words)],
		[
			[
				"ROUTE_MISSING",
				teamRequest("team.1"),
				`${routesFile(text)}: team.1: expected an object, got "opus"${tail("team.1")}`,
			],
			[
				"ROUTE_MISSING",
				teamRequest("team.2.thinking"),
				`${routesFile(missing)}: team.2.thinking: expected one word, got nothing${tail("team.2.thinking")}`,
			],
			[
				"ROUTE_MISSING",
				teamRequest("team.0.model"),
				`${routesFile(words)}: team.0.model: expected one word, got "two words"${tail("team.0.model")}`,
			],
		],
	);
});

/** Two researchers' routes of a list, each with its time limit: a Sol and an Opus, two opinions (D-251 (2)). */
const RESEARCHERS = [
	{ provider: "openai-codex", model: "gpt-6.1-sol", thinking: "high", timeout: "40m" },
	{ provider: "pi-claude", model: "claude-opus-5-5", thinking: "high", timeout: "50m" },
] as const;

/** `FULL` with the researcher entry `entry`, as the text of a routes file. */
function withResearcher(entry: unknown): string {
	return `${JSON.stringify({ ...FULL, researcher: entry })}\n`;
}

/** A route of the file in the form the readers give it, its time limit of whole minutes in milliseconds. */
function read<R extends { readonly timeout: string }>(route: R): Omit<R, "timeout"> & { readonly timeout: number } {
	return { ...route, timeout: Number(route.timeout.replace("m", "")) * 60_000 };
}

/** The error a question's routes of the project at `root` throw, as its class, code, next and message. */
function researchRefusal(root: string) {
	const error = thrown(() => copyResearchRoutes(promptRoot(root)));
	return [error.class, error.code, error.next, error.message];
}

// D-251 (2): two opinions, one route per researcher, a departure from A-030's one route per role for this role only.
test("a researcher list of two routes gives a question's two researchers a route each, in the list's order, and then the judge its route", async (t) => {
	const root = await project(t, withResearcher(RESEARCHERS));
	assert.deepEqual(copyResearchRoutes(promptRoot(root)), [
		read(RESEARCHERS[0]),
		read(RESEARCHERS[1]),
		read(FULL.judge),
	]);
});

// D-251 (2): a routes file of the form before the list stays valid (docs/setup.md, Routes file).
test("one researcher route serves both researchers of a question, and the judge's route comes third", async (t) => {
	const root = await project(t, fullWith());
	assert.deepEqual(copyResearchRoutes(promptRoot(root)), [
		read(FULL.researcher),
		read(FULL.researcher),
		read(FULL.judge),
	]);
});

test("ROUTE_MISSING: a researcher list of one route or of three refuses a question's routes with exit code 4, naming the file and the researcher entry", async (t) => {
	const [one, three] = await Promise.all([
		project(t, withResearcher([RESEARCHERS[0]])),
		project(t, withResearcher([...RESEARCHERS, RESEARCHERS[0]])),
	]);
	const entry =
		"the researcher entry, one route of provider, model, thinking and timeout or a list of 2 such routes, one per researcher";
	const refusal = (root: string, count: number) => [
		"environment",
		"ROUTE_MISSING",
		ownerRequest({
			need: `${entry} set in .agents/limen/routes.json`,
			without: "no researcher job of this project starts",
			question: `Which route do you set for the researcher: ${entry}?`,
		}),
		`${routesFile(root)}: researcher: expected one route or a list of 2 routes, got a list of ${count}; every researcher start refuses until the owner sets ${entry} in that file through the owner channel's land-owner`,
	];
	assert.deepEqual([researchRefusal(one), researchRefusal(three)], [refusal(one, 1), refusal(three, 3)]);
});

test("ROUTE_MISSING: a researcher list's entry without a timeout refuses a question's routes, naming the file and that entry's field", async (t) => {
	const { provider, model, thinking } = RESEARCHERS[1];
	const root = await project(t, withResearcher([RESEARCHERS[0], { provider, model, thinking }]));
	assert.deepEqual(researchRefusal(root), [
		"environment",
		"ROUTE_MISSING",
		ownerRequest({
			need: "researcher.1.timeout set in .agents/limen/routes.json",
			without: "no researcher job of this project starts",
			question: "Which route do you set for the researcher: researcher.1.timeout?",
		}),
		`${routesFile(root)}: researcher.1.timeout: expected a duration such as 90s, 20m or 2h, got nothing; every researcher start refuses until the owner sets researcher.1.timeout in that file through the owner channel's land-owner`,
	]);
});

test("ROUTE_MISSING: a routes file with no judge entry refuses a question's routes, naming the file and the judge", async (t) => {
	const root = await project(
		t,
		fullWith((routes) => {
			delete routes.judge;
		}),
	);
	const [, code, , message] = researchRefusal(root);
	assert.deepEqual(
		[code, message],
		[
			"ROUTE_MISSING",
			`${routesFile(root)} has no judge entry; every judge start refuses until the owner sets judge's provider, model, thinking and timeout in that file through the owner channel's land-owner`,
		],
	);
});

// T-27 (2): the list is a form of the researcher entry, so only an entry's unknown field is named, as a team's is.
test("an unknown field of a researcher list's entry is ignored and named, and the list itself is no ignored entry", async (t) => {
	const root = await project(t, withResearcher([RESEARCHERS[0], { ...RESEARCHERS[1], engine: "pi" }]));
	assert.deepEqual(
		ignoredRoutes(root).map(({ field, message }) => ({ field, message })),
		[
			{
				field: "researcher.1.engine",
				message:
					`${PROJECT_ROUTES}: researcher.1.engine: expected one of the fields provider, model, thinking or timeout,` +
					' got "pi"',
			},
		],
	);
});

// R-208 Change 1, A-011 (a): as every route, a team's comes from the published copy, never from the checkout.
test("A-011: the teams' routes come from the published copy's routes file while the checkout's holds another list", async (t) => {
	const root = await project(t, withTeams(TEAMS));
	await writeFile(join(root, PROJECT_ROUTES), withTeams([{ provider: "p", model: "checkout-model", thinking: "low" }]));
	assert.deepEqual(teamRoutes(root), TEAMS);
});

// A-011 (a), T-03: a job can write the checkout, so a route read there would be one a job chose for itself.
test("A-011: the routes come from the published copy's routes file while the checkout's names another model", async (t) => {
	const root = await project(t, fullWith());
	await writeFile(
		join(root, PROJECT_ROUTES),
		fullWith((routes) => {
			Object.assign(routes.worker ?? {}, { model: "checkout-model" });
		}),
	);
	assert.equal(jobRoute(root, "worker").model, FULL.worker.model);
});

// T-03, A-030: no environment variable sets a route; LIMEN_WORKER_MODEL is a removed name.
test("T-03: LIMEN_WORKER_MODEL set in the environment does not change the worker's route", async (t) => {
	const root = await project(t, fullWith());
	withEnvironment(t, { LIMEN_WORKER_MODEL: "openai-codex/gpt-6-astra:high" });
	assert.deepEqual(jobRoute(root, "worker"), { ...FULL.worker, timeout: 90 * 60_000 });
});

// D-181 (3): no reader falls back to the checkout.
test("NO_PUBLISHED_COPY: a route of a project with no published copy ends with exit code 4 naming the copy, though its checkout holds the file", async (t) => {
	const root = await checkout(t, fullWith());
	const { link } = copyLayout(root, await testCopyRoot(t));
	const error = thrown(() => jobRoute(root, "worker"));
	assert.deepEqual([error.code, error.message.includes(`${link} is missing`)], ["NO_PUBLISHED_COPY", true]);
});
