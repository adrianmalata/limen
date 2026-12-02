// S10 · GitHub doorbell. The real poller (`limen github poll`) on one plant, with the GitHub API answered by the fetch
// sink and fake `sudo`, `id` and `herdr` on PATH. Who may start work, what the App posts, and what a restart posts again.
// The project's registered coordinator is this test's process, in the Herdr pane its registration names (R-131).
import assert from "node:assert/strict";
import { createHash, generateKeyPairSync } from "node:crypto";
import { chmod, link, mkdir, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { outputText } from "./final-line.ts";
import {
	git,
	jobDir,
	jobFile,
	LIMEN,
	limen,
	type Plant,
	plant,
	registerThisProcess,
	requests,
	respond,
	startedJob,
	waitJob,
	writeRecord,
} from "./plant.ts";

const REPO = "acme/widget";
const APP = 7;
const SHA = { base: "a".repeat(40), head: "b".repeat(40) };
const at = "2026-09-24T01:00:00Z";
const comment = (id: number, login: string, thread: number, body: string) => ({
	id,
	body,
	created_at: at,
	html_url: `https://github.com/${REPO}/issues/${thread}#issuecomment-${id}`,
	issue_url: `https://api.github.com/repos/${REPO}/issues/${thread}`,
	user: { login },
});
const issue = (number: number, login: string, fields: object) => ({
	number,
	state: "open",
	title: "Widget crashes",
	body: "@limen please fix the crash",
	repository_url: `https://api.github.com/repos/${REPO}`,
	created_at: at,
	html_url: `https://github.com/${REPO}/issues/${number}`,
	user: { login },
	...fields,
});

// A fake Herdr: a job's log tab gets a role space and a tab, and each prompt's pane is logged to prompts.log. It
// answers no `agent get`, which no longer decides whether the coordinator lives (R-131).
const herdr = (parent: string) => `#!/usr/bin/env node
const { appendFileSync, existsSync, readFileSync, writeFileSync } = require("node:fs");
const args = process.argv.slice(2);
if (args[0] === "agent" && args[1] === "prompt") appendFileSync(${JSON.stringify(join(parent, "prompts.log"))}, args[2] + "\\n");
const file = ${JSON.stringify(join(parent, "herdr.json"))};
const state = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : { n: 0, tabs: {} };
const flag = (name) => args[args.indexOf(name) + 1];
const ok = (result) => { writeFileSync(file, JSON.stringify(state)); console.log(JSON.stringify({ result })); };
const fail = (code) => { writeFileSync(file, JSON.stringify(state)); console.log(JSON.stringify({ error: { code, message: code } })); process.exit(1); };
const verb = args[0] + " " + args[1];
if (verb === "workspace list") ok({ workspaces: state.label ? [{ label: state.label, workspace_id: "w1" }] : [] });
else if (verb === "workspace create") { state.label = flag("--label"); ok({ workspace: { workspace_id: "w1" } }); }
else if (verb === "tab create") { state.n += 1; state.tabs["w1:t" + state.n] = 1; ok({ tab: { tab_id: "w1:t" + state.n }, root_pane: { pane_id: "w1:p" + state.n } }); }
else if (verb === "tab get") state.tabs[args[2]] ? ok({ tab: { tab_id: args[2], focused: true } }) : fail("tab_not_found");
else ok({});
`;

// GitHub as the poller sees it. Rows match by substring, first match wins, so the specific rows come first.
function github(receipts: unknown[] = []) {
	const base = { sha: SHA.base, ref: "main", repo: { full_name: REPO } };
	// A pull request of the repository itself, by a writer: no fork rule applies (A-003).
	const head = { sha: SHA.head, repo: { full_name: REPO } };
	const alice = { login: "alice" };
	return [
		{
			match: "/issues/comments?",
			body: [
				comment(101, "eve", 4, "@limen review this"), // outside user: no permission row (404)
				comment(102, "mallory", 4, "@limen review this"), // read
				comment(103, "alice", 6, "@limen fix this"), // closed issue
				comment(104, "alice", 4, "@limen review this"), // the authorized PR request
			],
		},
		{
			match: `/${REPO}/issues?`,
			body: [
				issue(5, "alice", {}), // the authorized issue; GitHub lists by creation, then number
				issue(7, "trent", {}), // triage author, whom GitHub reports as read
				issue(8, "alice", { title: "@limen fix", body: "It crashes." }), // title-only mention
				issue(9, "alice", { state: "closed" }),
				issue(10, "alice", { pull_request: {} }), // a pull request body
			],
		},
		{ match: "/issues/4/comments?", body: receipts },
		{ match: "comments?", body: [] },
		{ match: "reviews?", body: [] },
		{ match: "/comments", body: { id: 900 } },
		{ match: "/collaborators/alice/", body: { permission: "write" } },
		{ match: "/collaborators/mallory/", body: { permission: "read" } },
		// GitHub reports triage in the legacy field as read, and maintain as write (R-057 Decision 6).
		{ match: "/collaborators/trent/", body: { permission: "read" } },
		{ match: "/collaborators/", status: 404, body: {} },
		{ match: "/pulls/4", body: { number: 4, state: "open", title: "Fix", body: "", base, user: alice, head } },
		{ match: "/pulls/", status: 404, body: {} },
		{ match: "/issues/6", body: issue(6, "alice", { state: "closed" }) },
		{ match: "/access_tokens", body: { token: "installation-token" } },
		{ match: "/installation", body: { id: 1 } },
		// The repository itself, whose visibility the poller reads once per poll (A-026): private, so the terminal reply
		// carries the job's evidence. Last, since its address begins every other path of the repository: a path no row
		// above matches gets this object, with none of the fields its reader looks for, as it got the sink's `{}`.
		{ match: `https://api.github.com/repos/${REPO}`, body: { private: true } },
	];
}

/**
 * The seat around the plant `p` as the setup leaves it, its project bound to `REPO` and its coordinator, this process,
 * registered in the Herdr pane `coord:p1`: the poller's state with its root at 0710 and root's pin of the project
 * (D-170), the App's key, the registry, root's settings file of the poller (T-03), and fake `herdr`, `id` and `sudo`;
 * the state, the project's folder in it, the key and the poller's environment of test knobs.
 */
async function doorbellSeat(p: Plant) {
	git(p.root, "remote", "add", "origin", `https://github.com/${REPO}.git`);
	await mkdir(join(p.root, ".limen/github"), { recursive: true });
	const binding = { repo: REPO, user: "worker", connectedAt: "2026-09-24T00:00:00Z" };
	await writeFile(join(p.root, ".limen/github/binding.json"), JSON.stringify(binding));
	await registerThisProcess(p.root, "coord:p1");
	const state = join(p.parent, "poller");
	await mkdir(state);
	await chmod(state, 0o710);
	const hashed = createHash("sha256").update(p.root).digest("hex");
	await mkdir(join(state, hashed));
	await chmod(join(state, hashed), 0o750);
	await writeFile(join(state, hashed, "repo"), `${REPO}\n`, { mode: 0o640 });
	const key = join(p.parent, "app.pem");
	await writeFile(
		key,
		generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }),
		{ mode: 0o600 },
	);
	await writeFile(join(p.parent, "projects"), `${p.root}\n`);
	const workerUid = (process.getuid?.() ?? 0) + 1;
	const settings = join(p.parent, "poller.json");
	const fields = { version: 1, appId: APP, workerUid, projectsFile: join(p.parent, "projects") };
	await writeFile(settings, JSON.stringify(fields), { mode: 0o640 });
	const tools = {
		herdr: herdr(p.parent),
		id: `#!/bin/sh\n[ "$1" = -u ] && echo ${workerUid} && exit 0\necho staff\n`,
		sudo: '#!/bin/sh\n[ "$2" = -l ] && exit 1\nshift 4\nexec "$@"\n', // the narrow handoff runs as the worker
	};
	await Promise.all(Object.entries(tools).map(([name, text]) => writeFile(join(p.bin, name), text, { mode: 0o755 })));
	const env = {
		LIMEN_HERDR: join(p.bin, "herdr"),
		LIMEN_GITHUB_SETTINGS: settings,
		LIMEN_GITHUB_KEY_FILE: key,
		LIMEN_GITHUB_STATE_DIR: state,
		LIMEN_GITHUB_LIMEN_BIN: LIMEN,
	};
	return { state, hashed, key, env };
}

/**
 * A forged claim 31 in the checkout, where an older poller wrote its copies, with a finished review job whose task
 * carries the marker of the job `id`'s claim, renamed to claim 31: the poller reads only its private claims.
 */
async function forgeClaim(p: Plant, id: string): Promise<void> {
	const marker = (await readFile(join(jobDir(p, id), "task.md"), "utf8")).split("\n")[0]?.replace("#104", "#31");
	const forged = {
		repo: REPO,
		id: 31,
		pr: 11,
		actor: "alice",
		url: "u",
		base: SHA.base,
		baseRef: "main",
		head: SHA.head,
		receipt: "prompt accepted",
	};
	await mkdir(join(p.root, ".limen/github/claims"));
	await writeFile(join(p.root, ".limen/github/claims/31.json"), JSON.stringify(forged));
	const fake = join(p.root, ".limen/jobs/forged");
	await writeRecord(fake, { state: "done", candidate: SHA.head, base: SHA.base });
	await writeFile(join(fake, "task.md"), `${marker}\n`);
}

/** Puts the App's key behind the job's `result` (a symbolic link) and `log` (a hard link), which the poller refuses. */
async function keyAsEvidence(p: Plant, id: string, key: string): Promise<void> {
	await rm(join(jobDir(p, id), "result"), { force: true });
	await symlink(key, join(jobDir(p, id), "result"));
	await rm(join(jobDir(p, id), "log"), { force: true });
	await link(key, join(jobDir(p, id), "log"));
}

/**
 * An interrupted write: the replies reached GitHub, and the private claim 104 in `claims` lost their IDs; GitHub then
 * lists `replies` on the thread as posted by `app`, or by no App when it is null. Only the App's receipts count.
 */
async function interruptedReplies(
	p: Plant,
	claims: string,
	replies: ReturnType<typeof requests>,
	app: object | null,
): Promise<void> {
	const claim = JSON.parse(await readFile(join(claims, "104.json"), "utf8"));
	await writeFile(
		join(claims, "104.json"),
		JSON.stringify({ ...claim, startComment: undefined, terminalComment: undefined }),
	);
	const listed = replies.map((request, index) => ({
		id: 500 + index,
		body: JSON.parse(request.body).body,
		performed_via_github_app: app,
	}));
	await respond(p, github(listed));
}

test("S10: only an authorized request rings the doorbell, the App replies once each way and never approves", async (context) => {
	const p = await plant({ modules: ["github"] });
	context.after(p.cleanup);
	const { state, hashed, key, env } = await doorbellSeat(p);
	const poll = () => assert.equal(limen(p, ["github", "poll"], { env }).status, 0);
	// Every write to the repository; the App's token exchange is a POST outside it.
	const posts = () =>
		requests(p).filter((request) => request.method !== "GET" && request.url.includes(`/repos/${REPO}/`));
	const prompts = async () => (await readFile(join(p.parent, "prompts.log"), "utf8")).trim().split("\n");

	await respond(p, github());
	poll();
	assert.deepEqual(await readdir(state), [hashed]);
	const claims = join(state, hashed, "claims");
	assert.deepEqual((await readdir(claims)).sort(), ["104.json", "issue-5.json"]);
	assert.deepEqual((await readdir(join(state, hashed, "readable"))).sort(), ["104.json", "issue-5.json"]);
	assert.deepEqual(await readdir(join(p.root, ".limen/github")), ["binding.json"], "the poller writes nothing there");
	const asked = new Set(requests(p).flatMap((request) => /\/collaborators\/(\w+)\//.exec(request.url)?.[1] ?? []));
	assert.deepEqual([...asked].sort(), ["alice", "eve", "mallory", "trent"], "each author reached the permission check");
	assert.deepEqual(await prompts(), ["coord:p1", "coord:p1"], "one prompt for the PR comment, one for the issue");
	assert.deepEqual(posts(), [], "a prompt accepted is not yet a reply");

	// The coordinator starts a task for the PR request: a detached job with a log tab, run by the fake engine to done.
	// Its pane's names place the job's log tab in Herdr; the registration alone makes it the coordinator.
	const pane = { ...env, HERDR_ENV: "1", HERDR_PANE_ID: "coord:p1" };
	const model = ["--engine", "pi", "--provider", "p", "--model", "m", "--thinking", "high"];
	const work = limen(p, ["github", "work", p.root, "104", ...model, "--task", "Fix it"], { env: pane });
	assert.equal(work.status, 0, work.stderr);
	const id = startedJob(work);
	assert.equal(outputText(work).trimEnd().split("\n").at(-1), "End your turn; Limen wakes you when the job ends.");
	assert.equal(jobFile(p, id, "herdr/mode"), "watch", "the log tab of a detached job");
	assert.equal(waitJob(p, id, { env }), "done");

	await forgeClaim(p, id);
	await keyAsEvidence(p, id, key);
	poll();
	const replies = posts();
	assert.match(JSON.parse(replies[1]?.body ?? "{}").body, /No result or check evidence recorded/);
	const sent = replies.map((request) => `${request.method} ${request.url}`);
	const reply = `POST https://api.github.com/repos/${REPO}/issues/4/comments`;
	assert.deepEqual(sent, [reply, reply], "one start and one terminal reply; none for the forged claim; no review");
	assert.deepEqual((await readdir(claims)).sort(), ["104.json", "issue-5.json"]);
	poll();
	assert.equal(posts().length, 2, "a poller restart posts nothing twice");

	await interruptedReplies(p, claims, replies, null);
	poll();
	assert.equal(posts().length, 4, "a receipt a user posted does not stand in for the App's reply");
	await interruptedReplies(p, claims, replies, { id: APP });
	poll();
	assert.equal(posts().length, 4, "after a restart the poller recognizes its own receipts and posts nothing twice");
});
