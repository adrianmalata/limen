// The poller's reconcile of one claim (src/integrations/github-poller.ts), with GitHub answered in the test's process:
// the replies for a claim whose job retire moved to the job archive, before or during the reconcile; the mode of the
// claim's readable copy under a strict umask; a pass whose settings file is missing; and the no-job answer it takes
// only from the project's live registered coordinator.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, realpath, rename, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { pollGithub, reconcileGithubClaim } from "../../src/integrations/github-poller.ts";
import type { CommandText } from "../../src/outcome.ts";
import { registrationFile } from "../../src/runtime/coordinator-registration.ts";
import { withEnvironment } from "../environment.ts";
import { own, writeRecord } from "../plant.ts";

const REPO = "acme/widget";
/** The App of root's settings file whose comments are the poller's own replies. */
const APP = 7;
const ID = "2026-11-20-pr-7-task-1a2b3c4d";
const FOLDER = `.limen/archive/2026-11/${ID}`;

/**
 * A project whose finished work job of claim 104 retire moved to the job archive with its `result`, the poller's
 * private copy of the claim with `fields` in its folder of the poller's state, with the claim folders a poll makes
 * there, and every request to GitHub kept in `posts` (the writes) and answered: a listing with no comment, a new
 * comment with its ID. `pass` is the project's poll as the poller holds it, with root's pin of `REPO`.
 */
async function archivedClaimJob(t: TestContext, fields: object) {
	const parent = await realpath(await mkdtemp(join(tmpdir(), "limen-poller-")));
	t.after(() => rm(parent, { recursive: true, force: true }));
	const root = join(parent, "project");
	const state = join(parent, "poller");
	await mkdir(join(root, ".limen"), { recursive: true });
	await mkdir(join(state, "claims"), { recursive: true });
	await mkdir(join(state, "readable"), { recursive: true });
	const branch = "limen/github-pr-7-104";
	const landed = { sha: "1".repeat(40), at: "2026-11-20T12:00:00.000Z" };
	await writeRecord(join(root, FOLDER), { state: "done", role: "worker", base: "0".repeat(40), branch, landed });
	await writeFile(join(root, FOLDER, "task.md"), `GitHub doorbell: ${REPO}#104\nCoordinator task: Fix it\n`);
	await writeFile(join(root, FOLDER, "result"), "Fixed the crash in widget.ts.\n");
	await writeFile(join(root, FOLDER, "log"), "the job's log\n");
	const claim = { repo: REPO, id: 104, pr: 7, actor: "alice", url: "u", base: "a".repeat(40), baseRef: "main" };
	await writeFile(join(state, "claims", "104.json"), JSON.stringify({ ...claim, head: "b".repeat(40), ...fields }));
	const posts: { url: string; body: string }[] = [];
	t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit = {}) => {
		const method = init.method ?? "GET";
		if (method !== "GET") {
			posts.push({ url, body: JSON.parse(String(init.body)).body });
		}
		const answer = method === "GET" ? [] : { id: 900 + posts.length };
		return new Response(JSON.stringify(answer), { status: 200, headers: { "content-type": "application/json" } });
	});
	return { root, state, pass: { root, state, pin: REPO, token: "token", appId: APP }, posts };
}

// R-031, review round 2, G1: before the fix the poller read `result` and `log` from .limen/jobs/<id>/, so its terminal
// reply said "No result or check evidence recorded." and named `limen show <id>`, which refuses an archived job.
test("the terminal reply of a claim whose job retire moved to the job archive carries its result and names its folder", async (t) => {
	const seen = { job: ID, branch: "limen/github-pr-7-104", receipt: "done", startComment: 899 };
	const { pass, posts } = await archivedClaimJob(t, seen);
	await reconcileGithubClaim(pass, 104);
	const [terminal] = posts;
	assert.deepEqual(
		[
			posts.map((post) => post.url),
			terminal?.body.includes("Fixed the crash in widget.ts."),
			terminal?.body.includes(`its folder in the job archive, \`${FOLDER}\``),
			terminal?.body.includes("limen show"),
		],
		[[`https://api.github.com/repos/${REPO}/issues/7/comments`], true, true, false],
		terminal?.body,
	);
});

// D-097 (4) (h), R-031 open point 7: the poller found the job in .limen/jobs/, a retire moved it before the reads of its
// `result` and `log`, and the one terminal reply said "No result or check evidence recorded." and named `limen show`.
test("the terminal reply of a claim whose job retire moved between the poller's lookup and its reads carries its result and names its folder", async (t) => {
	const { root, pass, posts } = await archivedClaimJob(t, {
		job: ID,
		branch: "limen/github-pr-7-104",
		receipt: "done",
	});
	const jobs = join(root, ".limen/jobs", ID);
	await mkdir(join(root, ".limen/jobs"), { recursive: true });
	await rename(join(root, FOLDER), jobs);
	// The start reply goes out after the lookup and before the reads; its post stands for a retire in between.
	const fetch = globalThis.fetch;
	t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit = {}) => {
		if ((init.method ?? "GET") !== "GET" && existsSync(jobs)) {
			await rename(jobs, join(root, FOLDER));
		}
		return fetch(url, init);
	});
	await reconcileGithubClaim(pass, 104);
	const terminal = posts.find((post) => post.body.includes("ended with state"));
	assert.deepEqual(
		[
			terminal?.body.includes("Fixed the crash in widget.ts."),
			terminal?.body.includes(`its folder in the job archive, \`${FOLDER}\``),
			terminal?.body.includes("limen show"),
		],
		[true, true, false],
		terminal?.body,
	);
});

// A job retired before the poller saw it past `starting` gets its start reply from the archive too (R-099's open
// point 2); `limen show` refuses such a job, so the reply names its folder.
test("the start reply of a claim whose job the poller first finds in the job archive names its folder, not limen show", async (t) => {
	const { pass, posts } = await archivedClaimJob(t, { receipt: "prompt accepted" });
	await reconcileGithubClaim(pass, 104);
	const [start] = posts;
	assert.deepEqual(
		[
			posts.length,
			start?.body.startsWith("Limen started a task"),
			start?.body.includes(`its folder in the job archive, \`${FOLDER}\``),
			start?.body.includes("limen show"),
		],
		[2, true, true, false],
		start?.body,
	);
});

// R-057 review round 3, note 1: the copy got 0640 only through the mode given to open, which a stricter umask of the
// poller's unit narrows to 0600, so the coordinator's account could not read it (GITHUB_STATE).
test("the poller writes a claim's readable copy at 0640 under a umask of 077", async (t) => {
	const { state, pass } = await archivedClaimJob(t, { receipt: "prompt accepted" });
	const earlier = process.umask(0o077);
	t.after(() => process.umask(earlier));
	await reconcileGithubClaim(pass, 104);
	assert.equal((await stat(join(state, "readable", "104.json"))).mode & 0o777, 0o640);
});

// T-03: the poller's settings come from root's file alone; a pass without it asks nothing of GitHub.
test("GITHUB_SETTINGS: a poll whose settings file is missing fails with exit class environment, names the file, and asks GitHub nothing", async (t) => {
	const parent = await realpath(await mkdtemp(join(tmpdir(), "limen-poller-settings-")));
	t.after(() => rm(parent, { recursive: true, force: true }));
	const missing = join(parent, "poller.json");
	withEnvironment(t, { LIMEN_GITHUB_SETTINGS: missing, LIMEN_GITHUB_STATE_DIR: parent });
	const asked: string[] = [];
	t.mock.method(globalThis, "fetch", async (url: string) => {
		asked.push(url);
		return new Response("{}", { status: 500 });
	});
	const quiet: CommandText = { line: () => {}, diagnostic: () => {} };
	await assert.rejects(pollGithub(quiet), (error: Error & { class?: string; code?: string }) => {
		assert.deepEqual(
			[error.class, error.code, error.message.includes(`${missing} is missing`)],
			["environment", "GITHUB_SETTINGS", true],
		);
		return true;
	});
	assert.deepEqual(asked, []);
});

const NONCE = "c".repeat(48);
/** When the project's coordinator registered, as the registration of `answered` holds it. */
const REGISTERED_AT = "2026-12-02T01:00:00.000Z";

/**
 * A project bound to `REPO`, whose registered coordinator is this process, with the poller's private claim 104, whose
 * prompt the coordinator accepted, and the no-job answer `github resolve` recorded for it, naming `coordinator` as its
 * writer; GitHub as in `archivedClaimJob`, its writes in `posts`.
 */
async function answeredClaim(t: TestContext, coordinator: unknown) {
	const claim = await archivedClaimJob(t, { receipt: "prompt accepted", outcomeNonce: NONCE });
	const { root } = claim;
	await rm(join(root, FOLDER), { recursive: true });
	await mkdir(join(root, ".limen/github/outcomes"), { recursive: true });
	const binding = { repo: REPO, user: "worker", connectedAt: "2026-11-19T00:00:00Z" };
	await writeFile(join(root, ".limen/github/binding.json"), JSON.stringify(binding));
	const { born, bootId } = await own();
	const registration = { root, pid: process.pid, born, ...(bootId ? { bootId } : {}), startedAt: REGISTERED_AT };
	await writeFile(registrationFile(root), JSON.stringify(registration));
	const answer = { repo: REPO, id: 104, coordinator, nonce: NONCE, answer: "Already fixed on main." };
	await writeFile(join(root, ".limen/github/outcomes/104.json"), JSON.stringify(answer));
	return claim;
}

// R-131 Change 2: the binding holds no pane any more, so the poller takes an answer only from the coordinator whose
// registration is the project's live one, named by its process and when it registered.
test("the poller replies with a no-job answer that names the project's live registration", async (t) => {
	const { pass, posts } = await answeredClaim(t, { pid: process.pid, startedAt: REGISTERED_AT });
	await reconcileGithubClaim(pass, 104);
	assert.deepEqual(
		posts.map((post) => post.body.includes("Already fixed on main.")),
		[true],
	);
});

test("the poller takes no no-job answer that a registration other than the live one recorded, nor one that names a pane", async (t) => {
	for (const coordinator of [{ pid: process.pid, startedAt: "2026-12-01T01:00:00.000Z" }, "coord:p1"]) {
		const { pass, posts } = await answeredClaim(t, coordinator);
		await reconcileGithubClaim(pass, 104);
		assert.deepEqual(posts, [], JSON.stringify(coordinator));
	}
});
