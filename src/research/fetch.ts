// The fetch of a collected run's cited sources (R-211, D-251 (4), D-255, B7, B13–B15). The research scan, which runs
// no model, calls it once a done researcher's run is collected and its folder holds no index (seat/research-account.ts),
// so the run's engine has ended and no later engine can change what it keeps. It reads the report's citations through
// src/research/sources.ts and keys each by its normal form against the question's named sources, in the report's order
// and once each; a citation with no key is not fetched, and the keys past `SOURCES` fail. It makes the run's sources
// folder once (src/research/runs.ts): a folder there already means a fetch was cut and anything else there is refused,
// so every key fails and nothing is fetched (Decision 2). A URL is fetched by Node's fetch, following a redirect only
// while the named sources cover its target, at most `HOPS` times; a repository's file by a blobless clone of its
// repository, once in the fetch, into the scan's clones' folder, then `git cat-file blob`, so only a file's bytes are
// kept (Decisions 7, 8). Each key's fetch, its redirects or its clone included, ends within `KEY_MS` (Decision 5), and
// a body over `SOURCE_BYTES` fails whole (Decision 6). A kept body is written byte for byte, and the index last. A
// reason is in Limen's words and holds no URL, so no user info, and no quote (A-008).
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import type { Stats } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { testKnob } from "../config.ts";
import { limitMilliseconds, limitValue } from "../limit-registry.ts";
import { cleanedUp } from "../operation.ts";
import { platform } from "../platform/platform.ts";
import { codeOf } from "../system-error.ts";
import { entryKind } from "./requests.ts";
import {
	clonesFolder,
	failedSource,
	type IndexedSource,
	keepSource,
	makeSourcesFolder,
	type RunEnd,
	writeSourcesIndex,
} from "./runs.ts";
import {
	citationsIn,
	isRepositoryPath,
	namedSources,
	normalSource,
	type RepositoryFile,
	repositoryFile,
	type Source,
} from "./sources.ts";

/** The most keys of a report the fetch fetches; the rest fail (T-10). */
const SOURCES = limitValue("research-sources");
/** The most bytes of a source the fetch keeps; a larger body fails whole (T-10, Decision 6). */
const SOURCE_BYTES = limitValue("research-source-bytes");
/** The time of one key's fetch, its redirects, or its repository's clone and read, together (T-10, Decision 5). */
const KEY_MS = limitMilliseconds("research-fetch-seconds");
/** The most redirects the fetch follows for one key (T-10). */
const HOPS = limitValue("research-fetch-hops");
/** The statuses of a redirect, whose `location` the fetch may follow; any other status is the answer. */
const REDIRECTS: readonly number[] = [301, 302, 303, 307, 308];
/** Why a key whose body passes the cap fails. */
const TOO_LARGE = `a body of more than the ${SOURCE_BYTES.toLocaleString("en-US")} bytes a source may have`;

/** What a run's fetch recorded: how many keys it kept and how many failed. */
export type FetchCounts = { readonly fetched: number; readonly failed: number };

/** A key's bytes, or why it failed. */
type Got = { readonly bytes: Uint8Array } | { readonly reason: string };
/** A key's time: the signal its end aborts, and the reason of a key past it. */
type Bound = { readonly signal: AbortSignal; readonly late: string };
/** A repository's clone in this fetch: its folder, or why it failed. */
type Clone = { readonly folder: string } | { readonly reason: string };
/** How a git call ended: with its exit code, its standard output within its cap and whether it passed the cap. */
type GitRun =
	| { readonly kind: "ended"; readonly code: number | null; readonly stdout: Buffer; readonly over: boolean }
	| { readonly kind: "not started"; readonly why: string };

/**
 * Fetches the cited sources of the collected run `end` of the question `question` into the run's sources folder and
 * writes its index; the counts of the keys kept and failed. `keyMs` is each key's time, the registry's unless a test
 * gives a shorter one. A clones' folder a cut fetch left goes first, and this fetch's goes when it ends.
 */
export async function fetchSources(end: RunEnd, question: string, keyMs = KEY_MS): Promise<FetchCounts> {
	const named = namedSources(question);
	const keys = [...new Set(citationsIn(end.report ?? "").flatMap((citation) => normalSource(citation, named) ?? []))];
	await removeClones();
	const there = await makeSourcesFolder(end);
	const sources =
		there === undefined
			? await fetchedOrFailed(end, keys, named, keyMs)
			: keys.map((form) => failedSource(form, refusedFolder(there)));
	await writeSourcesIndex(end, sources);
	const fetched = sources.filter((source) => source.status === "fetched").length;
	return { fetched, failed: sources.length - fetched };
}

/** Why no key is fetched into a sources folder whose name `there` stood at before this fetch. */
function refusedFolder(there: Stats): string {
	return there.isDirectory() ? "a fetch was cut" : `${entryKind(there)} stands where the sources folder goes`;
}

/**
 * Fetches each of `keys` of the run `run` in order and keeps each body in the run's sources folder: the index lines.
 * The clones' folder goes when the last key is done, and after a failure, which it never hides (T-01).
 */
async function fetchedOrFailed(
	run: RunEnd,
	keys: readonly string[],
	named: readonly Source[],
	keyMs: number,
): Promise<IndexedSource[]> {
	const clones = new Map<string, Clone>();
	const sources: IndexedSource[] = [];
	try {
		for (const [index, form] of keys.entries()) {
			if (index >= SOURCES) {
				sources.push(failedSource(form, `beyond the ${SOURCES} sources a report may have fetched`));
				continue;
			}
			const got = await fetchKey(form, named, clones, keyMs);
			sources.push("reason" in got ? failedSource(form, got.reason) : await keepSource(run, form, got.bytes));
		}
	} catch (error) {
		throw await cleanedUp(error, removeClones);
	}
	await removeClones();
	return sources;
}

/** Removes the clones' folder of the scan's state, with all it holds; one that is not there is no failure. */
async function removeClones(): Promise<void> {
	await rm(clonesFolder(), { recursive: true, force: true });
}

/**
 * The bytes of the key `form`, or why it failed, within `keyMs`: a repository's file of `repositoryFile`'s split, or
 * else a URL. Past the time every request and git call of the key is ended, and the key fails for its time.
 */
async function fetchKey(
	form: string,
	named: readonly Source[],
	clones: Map<string, Clone>,
	keyMs: number,
): Promise<Got> {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), keyMs);
	const bound: Bound = { signal: controller.signal, late: `the fetch did not end within ${keyMs / 1000} s` };
	try {
		const file = repositoryFile(form);
		const got = file === undefined ? await fetchUrl(form, named, bound) : await fetchFile(file, clones, bound);
		return "reason" in got && bound.signal.aborted ? { reason: bound.late } : got;
	} finally {
		clearTimeout(timer);
	}
}

/**
 * The body of the URL `form` by Node's fetch with no redirect of its own: a redirect is followed while its target, in
 * its normal form, is a URL the named sources cover, at most `HOPS` times; a status other than 2xx fails the key.
 */
async function fetchUrl(form: string, named: readonly Source[], bound: Bound): Promise<Got> {
	let url = form;
	for (let hops = 0; ; hops += 1) {
		const response = await requested(url, bound);
		if (!(response instanceof Response)) {
			return response;
		}
		if (!REDIRECTS.includes(response.status)) {
			return response.ok ? await bodyWithin(response, bound) : await answered(response);
		}
		await response.body?.cancel();
		if (hops >= HOPS) {
			return { reason: `more than the ${HOPS} redirects a source may take` };
		}
		const target = redirectTarget(response, url, named);
		if ("reason" in target) {
			return target;
		}
		url = target.form;
	}
}

/** The answer to a GET of `url` that follows no redirect, or why the request failed. */
async function requested(url: string, bound: Bound): Promise<Response | { readonly reason: string }> {
	try {
		return await fetch(url, { redirect: "manual", signal: bound.signal });
	} catch (error) {
		return { reason: requestFailure(error, bound) };
	}
}

/**
 * Why a request or the read of its body failed: the key's time when its signal ended it, else the network's failure,
 * which Node's fetch gives as a TypeError, with its system code; any other error is Limen's and goes on (T-01).
 */
function requestFailure(error: unknown, bound: Bound): string {
	if (bound.signal.aborted) {
		return bound.late;
	}
	if (error instanceof TypeError) {
		const code = codeOf(error.cause);
		return code === undefined ? "the request failed" : `the request failed (${code})`;
	}
	throw error;
}

/** Why a key whose answer `response` is neither 2xx nor a redirect fails: its status, its body unread. */
async function answered(response: Response): Promise<Got> {
	await response.body?.cancel();
	return { reason: `the server answered ${response.status}` };
}

/**
 * The normal form of the target of the redirect `response` to the request of `url`, when it is a URL the named sources
 * cover; else why it is not followed, which names no URL, so none of a target's user info.
 */
function redirectTarget(
	response: Response,
	url: string,
	named: readonly Source[],
): { readonly form: string } | { readonly reason: string } {
	const location = response.headers.get("location");
	if (location === null) {
		return { reason: `the server answered ${response.status} with no location` };
	}
	const target = URL.parse(location, url)?.href;
	const form = target === undefined ? undefined : normalSource({ source: target, quote: "", line: 0 }, named);
	return form === undefined || repositoryFile(form) !== undefined
		? { reason: "a redirect leads outside the sources the question names" }
		: { form };
}

/**
 * The body of `response` byte for byte while it is within `SOURCE_BYTES`, by its declared length or as it streams in;
 * a larger one fails whole, its rest unread (Decision 6).
 */
async function bodyWithin(response: Response, bound: Bound): Promise<Got> {
	if (Number(response.headers.get("content-length")) > SOURCE_BYTES) {
		await response.body?.cancel();
		return { reason: TOO_LARGE };
	}
	if (response.body === null) {
		return { bytes: new Uint8Array() };
	}
	const reader = response.body.getReader();
	const chunks: Uint8Array[] = [];
	let size = 0;
	for (;;) {
		const read = await nextChunk(reader, bound);
		if (typeof read === "string") {
			return { reason: read };
		}
		if (read.done) {
			return { bytes: Buffer.concat(chunks, size) };
		}
		size += read.value.byteLength;
		if (size > SOURCE_BYTES) {
			await reader.cancel();
			return { reason: TOO_LARGE };
		}
		chunks.push(read.value);
	}
}

/** One read of an answer's body: its next chunk, or that the body is done. */
type Chunk = Awaited<ReturnType<ReadableStreamDefaultReader<Uint8Array>["read"]>>;

/**
 * The next chunk of an answer's body that `reader` reads, or why the read failed (`requestFailure`), as a request that
 * got no answer is the key's reason (`requested`).
 */
async function nextChunk(reader: ReadableStreamDefaultReader<Uint8Array>, bound: Bound): Promise<Chunk | string> {
	try {
		return await reader.read();
	} catch (error) {
		return requestFailure(error, bound);
	}
}

/**
 * The bytes of the repository's file `file` at its revision: its repository is cloned once in the fetch, and a clone
 * that failed fails each later file of it; the path is read only by `isRepositoryPath`'s rule (R-199 Decision 11).
 */
async function fetchFile(file: RepositoryFile, clones: Map<string, Clone>, bound: Bound): Promise<Got> {
	if (!isRepositoryPath(file.path)) {
		return { reason: "a path that the rule of a repository's file refuses" };
	}
	const earlier = clones.get(file.repository);
	if (earlier !== undefined && "reason" in earlier) {
		return { reason: `the clone of its repository failed: ${earlier.reason}` };
	}
	const clone = earlier ?? (await cloneRepository(file.repository, bound));
	clones.set(file.repository, clone);
	if ("reason" in clone) {
		return clone;
	}
	const ran = await runGit(["cat-file", "blob", `${file.revision}:${file.path}`], clone.folder, bound, SOURCE_BYTES);
	if (ran.kind === "ended" && ran.over) {
		return { reason: TOO_LARGE };
	}
	if (ran.kind === "ended" && ran.code === 0) {
		return { bytes: ran.stdout };
	}
	return { reason: gitFailure(ran, bound, "the revision holds no file at that path") };
}

/**
 * A blobless clone of `repository` with no checkout, into a folder of the clones' folder, mode 0700, named by the
 * SHA-256 of the repository's URL, so no text of it names a path (Decision 8).
 */
async function cloneRepository(repository: string, bound: Bound): Promise<Clone> {
	const clones = clonesFolder();
	await mkdir(clones, { recursive: true, mode: 0o700 });
	const folder = join(clones, createHash("sha256").update(repository).digest("hex"));
	const args = ["clone", "--quiet", "--filter=blob:none", "--no-checkout", "--", cloneSource(repository), folder];
	const ran = await runGit(args, clones, bound, 0);
	if (ran.kind === "ended" && ran.code === 0) {
		return { folder };
	}
	const code = ran.kind === "ended" ? ran.code : null;
	return { reason: gitFailure(ran, bound, `git clone of the repository failed (exit ${code ?? "by a signal"})`) };
}

/** Why the git call `ran` failed: the key's time when its signal ended it, git's start, else `failed`. */
function gitFailure(ran: GitRun, bound: Bound, failed: string): string {
	if (bound.signal.aborted) {
		return bound.late;
	}
	return ran.kind === "not started" ? `git could not start (${ran.why})` : failed;
}

/**
 * The URL git clones `repository` from: its own, or in test mode with the knob LIMEN_RESEARCH_FILE_REPOSITORIES the
 * knob's folder at the repository's host and path, by git's file protocol, which the knob allows too (T-03).
 */
function cloneSource(repository: string): string {
	const local = testKnob("LIMEN_RESEARCH_FILE_REPOSITORIES");
	const url = URL.parse(repository);
	return local === undefined || url === null ? repository : pathToFileURL(join(local, url.host, url.pathname)).href;
}

/**
 * Git's environment for the fetch (B13, T-12): the scan's PATH, the clones' folder as its home, no prompt, no system or
 * global configuration, and the https protocol alone, which the test knob's local repositories add git's file to.
 */
function gitEnvironment(): NodeJS.ProcessEnv {
	return {
		PATH: process.env.PATH ?? "/usr/bin:/bin",
		HOME: clonesFolder(),
		GIT_TERMINAL_PROMPT: "0",
		GIT_CONFIG_NOSYSTEM: "1",
		GIT_CONFIG_GLOBAL: "/dev/null",
		GIT_ALLOW_PROTOCOL: testKnob("LIMEN_RESEARCH_FILE_REPOSITORIES") === undefined ? "https" : "https:file",
	};
}

/**
 * Runs git with `args` in `cwd` in a process group of its own, its standard output kept while it stays within `cap`
 * bytes (none read for a cap of 0); past the cap, or when the key's time ends, the group is killed, so no process of the
 * call outlives it, and the call ends once git's process and its pipes closed.
 */
function runGit(args: readonly string[], cwd: string, bound: Bound, cap: number): Promise<GitRun> {
	if (bound.signal.aborted) {
		return Promise.resolve({ kind: "ended", code: null, stdout: Buffer.alloc(0), over: false });
	}
	return new Promise((resolve) => {
		const child = spawn("git", args, {
			cwd,
			env: gitEnvironment(),
			detached: true,
			stdio: ["ignore", cap > 0 ? "pipe" : "ignore", "ignore"],
		});
		const chunks: Buffer[] = [];
		let size = 0;
		let over = false;
		let exited = false;
		const end = () => {
			if (child.pid !== undefined && !exited) {
				platform.signalProcessGroup(child.pid, "SIGKILL");
			}
		};
		bound.signal.addEventListener("abort", end, { once: true });
		child.stdout?.on("data", (chunk: Buffer) => {
			size += chunk.byteLength;
			if (size > cap) {
				over = true;
				end();
			} else {
				chunks.push(chunk);
			}
		});
		child.on("exit", () => {
			exited = true;
		});
		child.on("error", (error) => {
			bound.signal.removeEventListener("abort", end);
			resolve({ kind: "not started", why: codeOf(error) ?? error.message });
		});
		child.on("close", (code) => {
			bound.signal.removeEventListener("abort", end);
			resolve({ kind: "ended", code, stdout: Buffer.concat(chunks), over });
		});
	});
}
