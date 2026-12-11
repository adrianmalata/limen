// src/research/fetch.ts: the fetch of a collected run's cited sources into its sources folder, from a local HTTP server
// and from local repositories through the test knob, with each cap of the limit registry (R-211).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { chmod, mkdir, mkdtemp, readdir, readFile, realpath, rm, stat, symlink, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { limitValue } from "../../src/limit-registry.ts";
import { fetchSources } from "../../src/research/fetch.ts";
import { collectedPath, collectRun, type RunEnd } from "../../src/research/runs.ts";
import { withEnvironment } from "../environment.ts";

const RUN = { project: "0123456789ab", folder: "2026-12-11-why-does-url-parse", n: 1 } as const;
/** The named repository of the fixtures, which the test knob turns into a folder below the fixture's repositories. */
const REPOSITORY = "https://example.test/owner/repo";
/** A quote the reports cite, which no index or reason may hold (A-008). */
const QUOTE = "a quote only the report holds";

type Handler = (request: IncomingMessage, response: ServerResponse) => void;

type Fixture = {
	readonly dir: string;
	readonly state: string;
	/** The local server's origin, `http://127.0.0.1:<port>`. */
	readonly base: string;
	/** The path of each request the server got, in order. */
	readonly asked: string[];
	/** The folder whose `example.test/owner/repo` stands for the named repository through the test knob. */
	readonly repositories: string;
};

async function fixture(t: TestContext, handler: Handler = (_, response) => response.end("page")): Promise<Fixture> {
	const dir = await realpath(await mkdtemp(join(tmpdir(), "limen-fetch-")));
	t.after(() => rm(dir, { recursive: true, force: true }));
	const [state, repositories] = [join(dir, "state"), join(dir, "repositories")];
	await Promise.all([mkdir(state), mkdir(repositories)]);
	withEnvironment(t, { LIMEN_RESEARCH_STATE: state, LIMEN_RESEARCH_FILE_REPOSITORIES: repositories });
	const asked: string[] = [];
	const server = createServer((request, response) => {
		asked.push(request.url ?? "");
		handler(request, response);
	});
	server.listen(0, "127.0.0.1");
	await once(server, "listening");
	t.after(() => {
		server.closeAllConnections();
		server.close();
	});
	const address = server.address();
	assert.ok(address !== null && typeof address === "object", "the server listens on a port");
	return { dir, state, base: `http://127.0.0.1:${address.port}`, asked, repositories };
}

/** A question that names the server's `/docs/` and the fixture repository at `revision`. */
const questionOf = (f: Fixture, revision = "0123abc") => `Is it so? Read ${f.base}/docs/ and ${REPOSITORY}@${revision}`;

/** The collected run 1 whose report is `report`, collected as the scan collects it. */
async function collected(report: string | null): Promise<RunEnd> {
	const end: RunEnd = {
		version: 1,
		...RUN,
		role: "researcher",
		state: "done",
		failure: null,
		resetAt: null,
		report,
		startedAt: "2026-12-11T10:00:00.000Z",
		endedAt: "2026-12-11T10:20:00.000Z",
	};
	await collectRun(end);
	return end;
}

/** The folder of the collected run, which holds its end file, its index and its sources folder. */
const runFolder = () => join(collectedPath(RUN), "..");
const sourcesFolder = () => join(runFolder(), "sources");
const indexPath = () => join(runFolder(), "sources.json");
/** The run's index as JSON. */
const index = async (): Promise<unknown> => JSON.parse(await readFile(indexPath(), "utf8"));
/** The name of a kept source's file: the SHA-256 hex of its key. */
const fileOf = (form: string) => createHash("sha256").update(form).digest("hex");
/** The index line of a key kept with `bytes` bytes, and of a key that failed for `reason`. */
const fetchedLine = (form: string, bytes: number) => ({
	form,
	file: fileOf(form),
	status: "fetched",
	bytes,
	reason: null,
});
const failedLine = (form: string, reason: string) => ({ form, file: null, status: "failed", bytes: null, reason });
/** The citation of `source` in a report, with the quote. */
const cite = (source: string) => `${source} "${QUOTE}"`;
/** The reasons of the index's lines, in order. */
async function reasons(): Promise<unknown[]> {
	const read = await index();
	assert.ok(typeof read === "object" && read !== null && "sources" in read && Array.isArray(read.sources));
	return read.sources.map((line: { readonly reason: unknown }) => line.reason);
}

/** A redirect to `location`, with status 302. */
function redirect(response: ServerResponse, location: string): void {
	response.statusCode = 302;
	response.setHeader("location", location);
	response.end();
}

test("a covered URL's body is kept byte for byte as sources/<SHA-256 of its key>, mode 0644, and the index names it fetched with its bytes", async (t) => {
	const body = Buffer.from([0x3c, 0x70, 0x3e, 0xff, 0x00, 0xfe, 0x0a]);
	const f = await fixture(t, (_, response) => response.end(body));
	const form = `${f.base}/docs/page`;
	const end = await collected(`It says so: ${cite(`${form}#part`)}.`);
	assert.deepEqual(await fetchSources(end, questionOf(f)), { fetched: 1, failed: 0 });
	assert.deepEqual(await readFile(join(sourcesFolder(), fileOf(form))), body);
	assert.deepEqual(await index(), { version: 1, sources: [fetchedLine(form, body.length)] });
	const modes = [sourcesFolder(), join(sourcesFolder(), fileOf(form)), indexPath()];
	assert.deepEqual(
		await Promise.all(modes.map(async (path) => (await stat(path)).mode & 0o777)),
		[0o755, 0o644, 0o644],
	);
	assert.deepEqual(f.asked, ["/docs/page"]);
	assert.ok(!(await readFile(indexPath(), "utf8")).includes(QUOTE));
});

test("a redirect whose target the named sources cover is followed, and its body is kept under the cited source's key", async (t) => {
	const f = await fixture(t, (request, response) =>
		request.url === "/docs/old" ? redirect(response, "/docs/new") : response.end("new text"),
	);
	const form = `${f.base}/docs/old`;
	assert.deepEqual(await fetchSources(await collected(cite(form)), questionOf(f)), { fetched: 1, failed: 0 });
	assert.equal(await readFile(join(sourcesFolder(), fileOf(form)), "utf8"), "new text");
	assert.deepEqual(f.asked, ["/docs/old", "/docs/new"]);
});

// AC-6: no redirect leaves the named sources' coverage, and a reason holds no URL, so none of its user info.
test("a redirect out of the named sources, or to a URL with user info, is not followed, and the key fails with a reason that names no URL", async (t) => {
	const f = await fixture(t, (request, response) => {
		if (request.url === "/docs/away") {
			redirect(response, "/private/secret");
		} else if (request.url === "/docs/login") {
			redirect(response, `http://someone:hunter2@${f.base.slice("http://".length)}/docs/inside`);
		} else {
			response.end("must not be read");
		}
	});
	const [away, login] = [`${f.base}/docs/away`, `${f.base}/docs/login`];
	const end = await collected([cite(away), cite(login)].join("\n"));
	assert.deepEqual(await fetchSources(end, questionOf(f)), { fetched: 0, failed: 2 });
	const why = "a redirect leads outside the sources the question names";
	assert.deepEqual(await index(), { version: 1, sources: [failedLine(away, why), failedLine(login, why)] });
	assert.deepEqual(f.asked, ["/docs/away", "/docs/login"]);
	assert.deepEqual(await readdir(sourcesFolder()), []);
});

test("T-10: five redirects within the named sources are followed, and a sixth fails the key", async (t) => {
	const hops = limitValue("research-fetch-hops");
	const f = await fixture(t, (request, response) => {
		const [, chain, step] = /^\/docs\/(near|far)\/(\d+)$/.exec(request.url ?? "") ?? [];
		const end = chain === "near" ? hops : hops + 1;
		const next = Number(step) + 1;
		return next <= end ? redirect(response, `/docs/${chain}/${next}`) : response.end(`${chain} arrived`);
	});
	const [near, far] = [`${f.base}/docs/near/0`, `${f.base}/docs/far/0`];
	const end = await collected([cite(near), cite(far)].join("\n"));
	assert.deepEqual(await fetchSources(end, questionOf(f)), { fetched: 1, failed: 1 });
	assert.equal(await readFile(join(sourcesFolder(), fileOf(near)), "utf8"), "near arrived");
	assert.deepEqual(await reasons(), [null, "more than the 5 redirects a source may take"]);
	const farAsked = f.asked.filter((path) => path.startsWith("/docs/far/"));
	assert.deepEqual(farAsked, [
		"/docs/far/0",
		"/docs/far/1",
		"/docs/far/2",
		"/docs/far/3",
		"/docs/far/4",
		"/docs/far/5",
	]);
});

// Decision 6: a body over the cap fails whole, since a cut page would hold a quote check to a prefix. The server writes
// each body after its headers, so it declares no length and only the bytes as they stream in count; this is the
// registry's test of the cap (src/limit-registry.ts), since a declared length may be missing or false.
test("T-10: a body of 5,242,880 bytes is kept, and one of 5,242,881 bytes fails with no file, as its bytes stream in", async (t) => {
	const cap = limitValue("research-source-bytes");
	const f = await fixture(t, (request, response) => {
		response.write(Buffer.alloc(cap, 0x61));
		if (request.url === "/docs/over") {
			response.write(Buffer.from("b"));
		}
		response.end();
	});
	const [full, over] = [`${f.base}/docs/full`, `${f.base}/docs/over`];
	const end = await collected([cite(full), cite(over)].join("\n"));
	assert.deepEqual(await fetchSources(end, questionOf(f)), { fetched: 1, failed: 1 });
	assert.equal((await stat(join(sourcesFolder(), fileOf(full)))).size, 5_242_880);
	assert.deepEqual(await reasons(), [null, "a body of more than the 5,242,880 bytes a source may have"]);
	assert.deepEqual(await readdir(sourcesFolder()), [fileOf(full)]);
});

// Decision 6: a body that declares more than the cap fails before its bytes are read. The larger body sends 16 bytes
// and never ends, so only its declared length can fail it as too large.
test("T-10: a body that declares 5,242,880 bytes is kept, and one that declares 5,242,881 bytes fails with no file", async (t) => {
	const cap = limitValue("research-source-bytes");
	const f = await fixture(t, (request, response) => {
		if (request.url === "/docs/full") {
			response.end(Buffer.alloc(cap, 0x61));
		} else {
			response.setHeader("content-length", String(cap + 1));
			response.write(Buffer.alloc(16, 0x61));
		}
	});
	const [full, declared] = [`${f.base}/docs/full`, `${f.base}/docs/declared`];
	const end = await collected([cite(full), cite(declared)].join("\n"));
	assert.deepEqual(await fetchSources(end, questionOf(f)), { fetched: 1, failed: 1 });
	assert.equal((await stat(join(sourcesFolder(), fileOf(full)))).size, 5_242_880);
	assert.deepEqual(await reasons(), [null, "a body of more than the 5,242,880 bytes a source may have"]);
	assert.deepEqual(await readdir(sourcesFolder()), [fileOf(full)]);
});

// Decision 5: a key's time holds its whole fetch; past it the key fails and its request ends.
test("T-10: a key whose fetch passes its time fails, and its request is ended", async (t) => {
	let closed: Promise<unknown> = Promise.resolve();
	const f = await fixture(t, (request) => {
		closed = once(request.socket, "close");
	});
	const form = `${f.base}/docs/slow`;
	assert.deepEqual(await fetchSources(await collected(cite(form)), questionOf(f), 200), { fetched: 0, failed: 1 });
	assert.deepEqual(await reasons(), ["the fetch did not end within 0.2 s"]);
	await closed;
	assert.deepEqual(await readdir(sourcesFolder()), []);
});

test("a status other than 2xx fails the key, naming the status, and keeps no file", async (t) => {
	const f = await fixture(t, (_, response) => {
		response.statusCode = 404;
		response.end("not here");
	});
	const form = `${f.base}/docs/gone`;
	assert.deepEqual(await fetchSources(await collected(cite(form)), questionOf(f)), { fetched: 0, failed: 1 });
	assert.deepEqual(await index(), { version: 1, sources: [failedLine(form, "the server answered 404")] });
	assert.deepEqual(await readdir(sourcesFolder()), []);
});

test("T-10: a report's keys past the 20th fail, naming the cap, and the first 20 are fetched", async (t) => {
	const f = await fixture(t);
	const cap = limitValue("research-sources");
	const forms = Array.from({ length: cap + 1 }, (_, number) => `${f.base}/docs/p${number}`);
	const end = await collected(forms.map(cite).join("\n"));
	assert.deepEqual(await fetchSources(end, questionOf(f)), { fetched: 20, failed: 1 });
	assert.equal((await reasons()).at(-1), "beyond the 20 sources a report may have fetched");
	assert.deepEqual(
		f.asked,
		forms.slice(0, cap).map((form) => form.slice(f.base.length)),
	);
});

// AC-6: a key comes only from `normalSource`, so an uncovered citation is never fetched.
test("a citation the named sources do not cover gets no key and is not fetched", async (t) => {
	const f = await fixture(t);
	const form = `${f.base}/docs/a`;
	const report = [cite(`${f.base}/private/x`), cite("https://other.example/page"), cite(form)];
	assert.deepEqual(await fetchSources(await collected(report.join("\n")), questionOf(f)), { fetched: 1, failed: 0 });
	assert.deepEqual(await index(), { version: 1, sources: [fetchedLine(form, 4)] });
	assert.deepEqual(f.asked, ["/docs/a"]);
});

test("a key cited twice, once with a fragment, is fetched once and has one index line", async (t) => {
	const f = await fixture(t);
	const form = `${f.base}/docs/a`;
	const report = [cite(form), cite(`${form}#again`)];
	assert.deepEqual(await fetchSources(await collected(report.join("\n")), questionOf(f)), { fetched: 1, failed: 0 });
	assert.deepEqual(await index(), { version: 1, sources: [fetchedLine(form, 4)] });
	assert.deepEqual(f.asked, ["/docs/a"]);
});

test("a run with no report, or a report with no key, gets an index with no entry and fetches nothing", async (t) => {
	const f = await fixture(t);
	assert.deepEqual(await fetchSources(await collected(null), questionOf(f)), { fetched: 0, failed: 0 });
	assert.deepEqual(await index(), { version: 1, sources: [] });
	await rm(runFolder(), { recursive: true });
	assert.deepEqual(await fetchSources(await collected("No citation here."), questionOf(f)), { fetched: 0, failed: 0 });
	assert.deepEqual(await index(), { version: 1, sources: [] });
	assert.deepEqual(f.asked, []);
});

// Decision 2: the folder is made once, after the engine ended, so a cut fetch is never resumed into it.
test("a sources folder there with no index fails every key with a fetch was cut, and fetches nothing", async (t) => {
	const f = await fixture(t);
	const form = `${f.base}/docs/page`;
	const end = await collected(cite(form));
	await mkdir(sourcesFolder());
	assert.deepEqual(await fetchSources(end, questionOf(f)), { fetched: 0, failed: 1 });
	assert.deepEqual(await index(), { version: 1, sources: [failedLine(form, "a fetch was cut")] });
	assert.deepEqual([f.asked, await readdir(sourcesFolder())], [[], []]);
});

test("a symbolic link at the sources folder's place is refused: every key fails and nothing is written through it", async (t) => {
	const f = await fixture(t);
	const form = `${f.base}/docs/page`;
	const end = await collected(cite(form));
	const elsewhere = join(f.dir, "elsewhere");
	await mkdir(elsewhere);
	await symlink(elsewhere, sourcesFolder());
	assert.deepEqual(await fetchSources(end, questionOf(f)), { fetched: 0, failed: 1 });
	const why = "a symbolic link stands where the sources folder goes";
	assert.deepEqual(await index(), { version: 1, sources: [failedLine(form, why)] });
	assert.deepEqual([f.asked, await readdir(elsewhere)], [[], []]);
});

/** Runs git in `cwd` with no configuration of the laptop's. */
const git = (cwd: string, args: readonly string[]) =>
	execFileSync("git", args, {
		cwd,
		encoding: "utf8",
		env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" },
	}).trim();

/**
 * The fixture repository below the knob's folder, with `docs/setup.md` holding `text` and `docs/notes.md` in one
 * commit; its revision, cut to 7 digits as a question names it.
 */
async function repository(f: Fixture, text: string): Promise<string> {
	const root = join(f.repositories, "example.test", "owner", "repo");
	await mkdir(join(root, "docs"), { recursive: true });
	git(root, ["init", "-q"]);
	await writeFile(join(root, "docs", "setup.md"), text);
	await writeFile(join(root, "docs", "notes.md"), "notes\n");
	git(root, ["add", "."]);
	git(root, ["-c", "user.email=test@example.test", "-c", "user.name=test", "commit", "-qm", "setup"]);
	return git(root, ["rev-parse", "--short=7", "HEAD"]);
}

/**
 * A `git` first on PATH for the test `t` that appends its first word to `log` and then runs `script`, a shell line,
 * before it runs the real git with its words, so a test sees which git calls the fetch made and when.
 */
async function wrappedGit(t: TestContext, f: Fixture, script = ""): Promise<string> {
	const real = execFileSync("sh", ["-c", "command -v git"], { encoding: "utf8" }).trim();
	const bin = join(f.dir, "bin");
	const log = join(f.dir, "git.log");
	await mkdir(bin);
	await writeFile(join(bin, "git"), `#!/bin/sh\necho "$1" >> '${log}'\n${script}\nexec '${real}' "$@"\n`);
	await chmod(join(bin, "git"), 0o755);
	withEnvironment(t, { PATH: `${bin}:${process.env.PATH ?? ""}` });
	return log;
}

test("a named repository's file at its revision is cloned through the test knob once and kept by its key", async (t) => {
	const f = await fixture(t);
	const text = "Install root's Node, then run the smoke job — on a ticket.\n";
	const revision = await repository(f, text);
	const log = await wrappedGit(t, f);
	const [setup, missing, notes] = ["docs/setup.md", "docs/other.md", "docs/notes.md"].map(
		(path) => `${REPOSITORY}@${revision}:${path}`,
	);
	const report = [setup, missing, notes, setup].map((source) => cite(source ?? "")).join("\n");
	assert.deepEqual(await fetchSources(await collected(report), questionOf(f, revision)), { fetched: 2, failed: 1 });
	assert.equal(await readFile(join(sourcesFolder(), fileOf(setup ?? "")), "utf8"), text);
	assert.equal(await readFile(join(sourcesFolder(), fileOf(notes ?? "")), "utf8"), "notes\n");
	assert.deepEqual(await reasons(), [null, "the revision holds no file at that path", null]);
	assert.deepEqual((await readFile(log, "utf8")).split("\n"), ["clone", "cat-file", "cat-file", "cat-file", ""]);
});

// Decision 7: `git cat-file blob` refuses a tree, so a folder's listing never becomes a source.
test("a repository's folder at its revision fails the key, as no file stands at its path", async (t) => {
	const f = await fixture(t);
	const revision = await repository(f, "text\n");
	const folder = `${REPOSITORY}@${revision}:docs`;
	assert.deepEqual(await fetchSources(await collected(cite(folder)), questionOf(f, revision)), {
		fetched: 0,
		failed: 1,
	});
	assert.deepEqual(await index(), {
		version: 1,
		sources: [failedLine(folder, "the revision holds no file at that path")],
	});
});

// AC-6: a repository's path comes only through `isRepositoryPath`, so the question names the repository at the cited
// revision and only the path's `..` segment keeps the citation from a key.
test("a repository's file whose path the rule refuses gets no key", async (t) => {
	const f = await fixture(t);
	const refused = `${REPOSITORY}@0123abc:docs/../docs/setup.md`;
	assert.deepEqual(await fetchSources(await collected(cite(refused)), questionOf(f)), { fetched: 0, failed: 0 });
	assert.deepEqual(await index(), { version: 1, sources: [] });
});

// Decision 8: the clones live for one run's fetch; a cut fetch's clones go when the next fetch starts.
test("the clones' folder is gone after a fetch, and one a cut fetch left is gone before the next fetch clones", async (t) => {
	const f = await fixture(t);
	const revision = await repository(f, "text\n");
	const leftover = join(f.state, "clones", "leftover");
	await mkdir(leftover, { recursive: true });
	await writeFile(join(leftover, "file"), "left by a cut fetch");
	const log = await wrappedGit(t, f, `[ -e '${leftover}' ] && echo leftover-seen >> '${join(f.dir, "git.log")}'`);
	const end = await collected(cite(`${REPOSITORY}@${revision}:docs/setup.md`));
	assert.deepEqual(await fetchSources(end, questionOf(f, revision)), { fetched: 1, failed: 0 });
	assert.deepEqual((await readFile(log, "utf8")).split("\n"), ["clone", "cat-file", ""]);
	assert.deepEqual(await readdir(f.state), ["results"]);
});

// Change 1: the clones are the scan's alone, unlike `results/`, which the agents' side reads. With no umask, any other
// mode the fetch gave the folder would show.
test("a repository is cloned into a clones' folder of mode 0700", async (t) => {
	const f = await fixture(t);
	const revision = await repository(f, "text\n");
	const seen = join(f.dir, "clones-mode");
	await wrappedGit(t, f, `[ "$1" = clone ] && stat -c %a '${join(f.state, "clones")}' > '${seen}'`);
	const end = await collected(cite(`${REPOSITORY}@${revision}:docs/setup.md`));
	const earlier = process.umask(0);
	try {
		assert.deepEqual(await fetchSources(end, questionOf(f, revision)), { fetched: 1, failed: 0 });
	} finally {
		process.umask(earlier);
	}
	assert.equal(await readFile(seen, "utf8"), "700\n");
});

// Decision 5: the clone of a repository's first file counts in that key's time, and its process is ended past it.
test("a clone that passes its key's time fails the key, and its git is ended", async (t) => {
	const f = await fixture(t);
	const pid = join(f.dir, "git.pid");
	await wrappedGit(t, f, `[ "$1" = clone ] && echo $$ > '${pid}' && exec sleep 30`);
	const end = await collected(cite(`${REPOSITORY}@0123abc:docs/setup.md`));
	assert.deepEqual(await fetchSources(end, questionOf(f), 300), { fetched: 0, failed: 1 });
	assert.deepEqual(await reasons(), ["the fetch did not end within 0.3 s"]);
	const sleeping = Number(await readFile(pid, "utf8"));
	assert.throws(() => process.kill(sleeping, 0), { code: "ESRCH" });
});

// Deviation 5: a repository is cloned once in a fetch, so a clone that failed, here of a repository the knob's folder
// does not hold, fails each later file of it with the clone's reason.
test("a repository whose clone failed fails its next file with the clone's reason", async (t) => {
	const f = await fixture(t);
	const files = ["docs/setup.md", "docs/other.md"].map((path) => `${REPOSITORY}@0123abc:${path}`);
	const end = await collected(files.map(cite).join("\n"));
	assert.deepEqual(await fetchSources(end, questionOf(f)), { fetched: 0, failed: 2 });
	const failed = "git clone of the repository failed (exit 128)";
	assert.deepEqual(await reasons(), [failed, `the clone of its repository failed: ${failed}`]);
});
