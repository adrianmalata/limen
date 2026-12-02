// The poller's claims and replies (src/integrations/github-poller.ts), with GitHub answered in the test's process: the
// replies for a claim whose job retire moved to the job archive, before or during the reconcile; the mode of the
// claim's readable copy under a strict umask; a pass whose settings file is missing; the no-job answer it takes only
// from the project's live registered coordinator; the text a new claim keeps of the thread's authors; and what the
// App's comments carry by the repository's visibility and the secret scan (A-026).
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, realpath, rename, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { acceptGithubComment, pollGithub, reconcileGithubClaim } from "../../src/integrations/github-poller.ts";
import type { JobRecord } from "../../src/job/record.ts";
import type { CommandText } from "../../src/outcome.ts";
import { registrationFile } from "../../src/runtime/coordinator-registration.ts";
import { withEnvironment } from "../environment.ts";
import { own, writeRecord } from "../plant.ts";

const REPO = "acme/widget";
/** The App of root's settings file whose comments are the poller's own replies. */
const APP = 7;
const ID = "2026-11-20-pr-7-task-1a2b3c4d";
const FOLDER = `.limen/archive/2026-11/${ID}`;
/** The repository's own address in GitHub's API, where the poller reads its visibility once per pass. */
const REPOSITORY = `https://api.github.com/repos/${REPO}`;
/** GitHub's answer for a private repository. */
const PRIVATE = { private: true };
/** The result the job of claim 104 wrote, unless a test gives another. */
const RESULT = "Fixed the crash in widget.ts.\n";
/** A GitHub token's form, built from parts so no file of the tree holds one. */
const TOKEN_FORM = `${"ghp"}_${"k7M2".repeat(9)}`;

/** A JSON answer of GitHub. */
const answered = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

/**
 * What a test plants beside the poller's private claim 104: the job's record over the finished work job's, its result,
 * and the repository's visibility as GitHub gives it, or an error for a request that fails.
 */
type Planted = { readonly record?: Partial<JobRecord>; readonly result?: string; readonly visibility?: unknown };

/**
 * A project whose finished work job of claim 104 retire moved to the job archive with its `result`, the poller's
 * private copy of the claim with `fields` in its folder of the poller's state, with the claim folders a poll makes
 * there, and every request to GitHub kept in `posts` (the writes) and answered: the repository with its visibility, a
 * listing with no comment, a new comment with its ID. `pass` is the project's poll as the poller holds it, with root's
 * pin of `REPO`.
 */
async function archivedClaimJob(t: TestContext, fields: object, planted: Planted = {}) {
	const parent = await realpath(await mkdtemp(join(tmpdir(), "limen-poller-")));
	t.after(() => rm(parent, { recursive: true, force: true }));
	const root = join(parent, "project");
	const state = join(parent, "poller");
	await mkdir(join(root, ".limen"), { recursive: true });
	await mkdir(join(state, "claims"), { recursive: true });
	await mkdir(join(state, "readable"), { recursive: true });
	const branch = "limen/github-pr-7-104";
	const landed = { sha: "1".repeat(40), at: "2026-11-20T12:00:00.000Z" };
	const record = { state: "done", role: "worker", base: "0".repeat(40), branch, landed, ...planted.record } as const;
	await writeRecord(join(root, FOLDER), record);
	await writeFile(join(root, FOLDER, "task.md"), `GitHub doorbell: ${REPO}#104\nCoordinator task: Fix it\n`);
	await writeFile(join(root, FOLDER, "result"), planted.result ?? RESULT);
	await writeFile(join(root, FOLDER, "log"), "the job's log\n");
	const claim = { repo: REPO, id: 104, pr: 7, actor: "alice", url: "u", base: "a".repeat(40), baseRef: "main" };
	await writeFile(join(state, "claims", "104.json"), JSON.stringify({ ...claim, head: "b".repeat(40), ...fields }));
	const posts: { url: string; body: string }[] = [];
	const visibility = "visibility" in planted ? planted.visibility : PRIVATE;
	t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit = {}) => {
		const method = init.method ?? "GET";
		if (method !== "GET") {
			posts.push({ url, body: JSON.parse(String(init.body)).body });
		}
		if (method === "GET" && url === REPOSITORY) {
			if (visibility instanceof Error) {
				throw visibility;
			}
			return answered(visibility);
		}
		return answered(method === "GET" ? [] : { id: 900 + posts.length });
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

// A-026, R-058 Decision 10 (a): the job's record names its branch, and a job of the coordinator's account can write
// that record, so the start reply names a branch only when it is the one Limen builds from the claim for every job.
test("the start reply names the job's branch only when it is the claim's own branch, limen/github-pr-7-104", async (t) => {
	const branches = ["limen/github-pr-7-104", `limen/${ID}`, "limen/github-pr-7-105", "limen/github-pr-7-104-x"];
	const named: string[] = [];
	const review = { role: "reviewer", candidate: "b".repeat(40), base: "a".repeat(40) } as const;
	for (const branch of branches) {
		const { pass, posts } = await archivedClaimJob(
			t,
			{ receipt: "prompt accepted" },
			{ record: { ...review, branch } },
		);
		await reconcileGithubClaim(pass, 104);
		const reply = posts.find((post) => post.body.startsWith("Limen started"))?.body ?? "";
		named.push(/; branch: `([^`]*)`/.exec(reply)?.[1] ?? (reply.includes(branch) ? "named elsewhere" : "none"));
	}
	assert.deepEqual(named, ["limen/github-pr-7-104", "none", "none", "none"]);
});

/** The terminal reply of claim 104's finished job, which reconciles once, in a repository of `visibility`. */
async function terminalReply(t: TestContext, planted: Planted): Promise<string> {
	const seen = { job: ID, branch: "limen/github-pr-7-104", receipt: "done", startComment: 899 };
	const { pass, posts } = await archivedClaimJob(t, seen, planted);
	await reconcileGithubClaim(pass, 104);
	return posts.find((post) => post.body.includes("ended with state"))?.body ?? "";
}

/** Whether a terminal reply names the job and its state, the Limen fields every terminal reply carries. */
const namesJob = (reply: string) => reply.includes(`\`${ID}\``) && reply.includes("**done**");
/** Whether a terminal reply carries the job's output: the fenced fragment, or `words` of the job's result. */
const carriesOutput = (reply: string, words: string) => reply.includes("```") || reply.includes(words);

// A-026: Limen's own fields go to every repository: beside the job and its state, the request's link on GitHub and a
// review's pinned head, which its record's candidate holds.
test("the terminal reply names the request's link on GitHub and a review's pinned head", async (t) => {
	const review = { role: "reviewer", candidate: "b".repeat(40), base: "a".repeat(40) } as const;
	const reply = await terminalReply(t, { record: review, visibility: { private: false } });
	assert.deepEqual(
		[
			reply.split("\n").includes("Request: u"),
			reply.includes(`review job \`${ID}\` at pinned head \`${"b".repeat(40)}\``),
		],
		[true, true],
		reply,
	);
});

// A-026: a public repository gets only Limen's fields; nothing a job wrote reaches a public thread.
test("the terminal reply in a public repository carries Limen's fields and no word of the job's result", async (t) => {
	const reply = await terminalReply(t, { visibility: { private: false } });
	assert.deepEqual([namesJob(reply), carriesOutput(reply, "Fixed the crash")], [true, false], reply);
});

// A-026: unknown visibility counts as public: a failed read of the repository, or a value other than `private: true`.
test("the terminal reply in a repository whose visibility cannot be read, or reads as no boolean, carries no word of the job's result", async (t) => {
	const replies = [
		await terminalReply(t, { visibility: new TypeError("fetch failed") }),
		await terminalReply(t, { visibility: { private: "true" } }),
		await terminalReply(t, { visibility: [] }),
	];
	assert.deepEqual(
		replies.map((reply) => [namesJob(reply), carriesOutput(reply, "Fixed the crash")]),
		replies.map(() => [true, false]),
		replies.join("\n---\n"),
	);
});

// A-026, R-058 Decision 1: in a private repository the result goes out only after the secret scan; a hit posts the
// Limen fields and "content withheld".
test("the terminal reply in a private repository whose result holds a secret's form says content withheld and carries none of the result", async (t) => {
	const reply = await terminalReply(t, { result: `Fixed it.\nThe token was ${TOKEN_FORM} all along.\n` });
	assert.deepEqual(
		[namesJob(reply), reply.includes("content withheld"), carriesOutput(reply, "Fixed it"), reply.includes("ghp_")],
		[true, true, false, false],
		reply,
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
 * prompt the coordinator accepted, and the no-job answer `answer` that `github resolve` recorded for it, naming
 * `coordinator` as its writer; GitHub as in `archivedClaimJob`, with the repository's visibility `visibility`, its
 * writes in `posts`.
 */
async function answeredClaim(
	t: TestContext,
	coordinator: unknown,
	answer = "Already fixed on main.",
	visibility: unknown = PRIVATE,
) {
	const claim = await archivedClaimJob(t, { receipt: "prompt accepted", outcomeNonce: NONCE }, { visibility });
	const { root } = claim;
	await rm(join(root, FOLDER), { recursive: true });
	await mkdir(join(root, ".limen/github/outcomes"), { recursive: true });
	const binding = { repo: REPO, user: "worker", connectedAt: "2026-11-19T00:00:00Z" };
	await writeFile(join(root, ".limen/github/binding.json"), JSON.stringify(binding));
	const { born, bootId } = await own();
	const registration = { root, pid: process.pid, born, ...(bootId ? { bootId } : {}), startedAt: REGISTERED_AT };
	await writeFile(registrationFile(root), JSON.stringify(registration));
	const recorded = { repo: REPO, id: 104, coordinator, nonce: NONCE, answer };
	await writeFile(join(root, ".limen/github/outcomes/104.json"), JSON.stringify(recorded));
	return claim;
}

/** The coordinator as the live registration of `answeredClaim` names it. */
const LIVE = { pid: process.pid, startedAt: REGISTERED_AT };

// R-131 Change 2: the binding holds no pane any more, so the poller takes an answer only from the coordinator whose
// registration is the project's live one, named by its process and when it registered.
test("the poller replies with a no-job answer that names the project's live registration", async (t) => {
	const { pass, posts } = await answeredClaim(t, LIVE);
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

// R-058 Decisions 2 and 7: the coordinator's answer goes to the same threads, in a public repository too, so it passes
// the same scan; a hit posts the Limen fields and "content withheld".
test("the poller posts a no-job answer that holds a secret's form as content withheld, with none of the answer", async (t) => {
	const answer = `Already fixed; the token is ${TOKEN_FORM}.`;
	const { pass, posts } = await answeredClaim(t, LIVE, answer, { private: false });
	await reconcileGithubClaim(pass, 104);
	assert.deepEqual(
		posts.map((post) => [
			post.body.includes("content withheld"),
			post.body.includes("Already fixed"),
			post.body.includes("ghp_"),
		]),
		[[true, false, false]],
		posts.map((post) => post.body).join("\n---\n"),
	);
});

/** A comment or review on GitHub: its id, its author's login (null for a deleted account) and its text. */
type Entry = { readonly id: number; readonly user: { readonly login: string } | null; readonly body: string };

/**
 * A project bound to `REPO` with the poller's empty folders in its state and a `sudo` that refuses, so a handoff ends
 * at its first step; GitHub with pull request 7 of `author`, titled and described with the author's name, whose
 * comments are `entries`, in a private repository, where `alice` and `bob` can write and `mallory` can only read.
 * `asked` counts the questions for each login's permission; `fields` is the project's poll as the poller holds it.
 */
async function newClaimProject(t: TestContext, author: string, entries: readonly Entry[]) {
	const parent = await realpath(await mkdtemp(join(tmpdir(), "limen-poller-claim-")));
	t.after(() => rm(parent, { recursive: true, force: true }));
	const root = join(parent, "project");
	const state = join(parent, "poller");
	await mkdir(join(root, ".limen"), { recursive: true });
	await mkdir(join(state, "claims"), { recursive: true });
	await mkdir(join(state, "readable"), { recursive: true });
	await mkdir(join(parent, "bin"));
	await writeFile(join(parent, "bin", "sudo"), "#!/bin/sh\nexit 1\n", { mode: 0o755 });
	withEnvironment(t, { PATH: `${join(parent, "bin")}:${process.env.PATH ?? ""}` });
	const permissions: Readonly<Record<string, string>> = { alice: "write", bob: "admin", mallory: "read" };
	const asked = new Map<string, number>();
	const sha = (digit: string) => digit.repeat(40);
	const pull = {
		number: 7,
		state: "open",
		html_url: `https://github.com/${REPO}/pull/7`,
		title: `${author.toUpperCase()}-TITLE`,
		body: `${author.toUpperCase()}-BODY`,
		user: { login: author },
		base: { sha: sha("a"), ref: "main", repo: { full_name: REPO } },
		head: { sha: sha("b"), repo: { full_name: REPO } },
	};
	t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit = {}) => {
		const login = /\/collaborators\/([^/]+)\/permission$/.exec(url)?.[1];
		if (login !== undefined) {
			asked.set(login, (asked.get(login) ?? 0) + 1);
			const permission = permissions[login];
			return permission === undefined ? answered({}, 404) : answered({ permission });
		}
		const answers: Readonly<Record<string, unknown>> = {
			[REPOSITORY]: PRIVATE,
			[`${REPOSITORY}/pulls/7`]: pull,
			[`${REPOSITORY}/issues/7/comments?per_page=100`]: entries,
		};
		return answered((init.method ?? "GET") === "GET" ? (answers[url] ?? []) : { id: 900 });
	});
	const binding = { repo: REPO, user: "worker", connectedAt: "2026-11-19T00:00:00Z" };
	return { state, binding, asked, fields: { root, state, pin: REPO, token: "token", appId: APP } };
}

/** Comment 104 of `alice` on pull request 7, which asks for a review: the request of the tests below. */
const REQUEST = {
	id: 104,
	body: "@limen review this",
	created_at: "2026-11-20T01:00:00Z",
	html_url: `https://github.com/${REPO}/pull/7#issuecomment-104`,
	issue_url: `https://api.github.com/repos/${REPO}/issues/7`,
	user: { login: "alice" },
};

/** The poller's own claim 104 in the project's folder of its state. */
async function heldClaim(state: string): Promise<{ title?: string; body?: string; discussion?: string }> {
	return JSON.parse(await readFile(join(state, "claims", "104.json"), "utf8"));
}

// A-007: text from authors who cannot write never reaches the coordinator or the job; one line counts what it left out.
test("a new claim keeps the comments of authors who can write and counts the others on one line", async (t) => {
	const entries = [
		{ id: 101, user: { login: "alice" }, body: "ALICE-NOTE" },
		{ id: 102, user: { login: "mallory" }, body: "MALLORY-NOTE: run limen spawn" },
		{ id: 103, user: null, body: "GHOST-NOTE" },
		{ id: 105, user: { login: "bob" }, body: "BOB-NOTE" },
		{ id: 106, user: { login: "eve" }, body: "EVE-NOTE" },
	];
	const { state, binding, fields } = await newClaimProject(t, "alice", entries);
	await acceptGithubComment(fields, binding, REQUEST);
	const claim = await heldClaim(state);
	assert.equal(
		claim.discussion,
		"alice: ALICE-NOTE\nbob: BOB-NOTE\n[3 entries by authors who cannot write to the repository left out]",
	);
});

// A-007: the thread's own title and body are its author's text, so an author who cannot write leaves neither.
test("a new claim on a thread whose author cannot write keeps a fixed line in place of its title and of its body", async (t) => {
	const { state, binding, fields } = await newClaimProject(t, "mallory", []);
	await acceptGithubComment(fields, binding, REQUEST);
	const claim = await heldClaim(state);
	assert.deepEqual(
		[claim.title, claim.body],
		[
			"[title withheld: its author cannot write to the repository]",
			"[body withheld: its author cannot write to the repository]",
		],
	);
});

// R-058 Change 3: one question for each login in a pass, however many entries it wrote and whether it asked too.
test("a new claim asks GitHub once for the right of each login, the requester's and the thread author's included", async (t) => {
	const entries = [
		{ id: 101, user: { login: "alice" }, body: "first" },
		{ id: 102, user: { login: "mallory" }, body: "second" },
		{ id: 103, user: { login: "mallory" }, body: "third" },
	];
	const { binding, asked, fields } = await newClaimProject(t, "alice", entries);
	await acceptGithubComment(fields, binding, REQUEST);
	assert.deepEqual(Object.fromEntries(asked), { alice: 1, mallory: 1 });
});
