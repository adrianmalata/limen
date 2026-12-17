import { spawnSync } from "node:child_process";
import { createSign, randomBytes } from "node:crypto";
import type { Stats } from "node:fs";
import { chmod, mkdir, readdir, readFile, realpath, stat } from "node:fs/promises";
import { isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { atomicWrite } from "../atomic-write.ts";
import {
	arrayOf,
	at,
	boolean,
	checkValue,
	either,
	isoTime,
	matching,
	nullOr,
	numberIn,
	object,
	optional,
	string,
	type Validator,
	zonedTime,
} from "../boundary.ts";
import { readJobFile } from "../job/record.ts";
import { limitMilliseconds, limitValue } from "../limit-registry.ts";
import { lockPath, withLock } from "../lock.ts";
import { runOperation } from "../operation.ts";
import { type CommandText, EXIT_CODES, failureOf, LimenError, refused } from "../outcome.ts";
import { type RootOwnedProblem, rootOwnedProblem, rootOwnedTop, rootOwnedUid } from "../platform/root-owned.ts";
import { moduleOn } from "../project/modules.ts";
import { liveRegistration } from "../runtime/coordinator-registration.ts";
import { runLimen } from "../runtime/launcher.ts";
import { hasCode } from "../system-error.ts";
import {
	answerComment,
	type RepositoryAnswer,
	readVisibility,
	startComment,
	terminalComment,
	type Visibility,
} from "./github-outbound.ts";
import {
	claimId,
	claimIdOf,
	commitId,
	type GithubBinding,
	type GithubClaim,
	githubClaimOf,
	githubData,
	githubDir,
	githubNumber,
	githubSubject,
	HANDOFF_NONCE,
	HANDOFF_NONCE_BYTES,
	matchedGithubJob,
	POLLER_REFUSAL,
	pollLock,
	privateClaimPath,
	privateFolder,
	projectState,
	pullRef,
	readableClaimPath,
	readableFolder,
	readBinding,
	readPin,
	repositoryName,
} from "./github-review.ts";
import {
	appKeyFile,
	type GithubSettings,
	limenCli,
	pollerSettings,
	pollerStateRoot,
	SETUP,
} from "./github-settings.ts";

const API = "https://api.github.com";
const PAGE = 100;
/** The longest no-job answer the poller posts, as `github resolve` writes it (T-10). */
const GITHUB_ANSWER_MAX = limitValue("github-answer-characters");
/** The most characters a claim keeps of its thread's title, body and discussion and of its triggering comment (T-10). */
const TITLE_CHARACTERS = limitValue("github-title-characters");
const BODY_CHARACTERS = limitValue("github-body-characters");
const DISCUSSION_CHARACTERS = limitValue("github-discussion-characters");
const COMMENT_CHARACTERS = limitValue("github-comment-characters");
/**
 * The most characters a claim's discussion keeps of one comment and of one listing, and the comments of a listing it
 * reads, its first page (T-10).
 */
const EXCERPT_CHARACTERS = limitValue("github-excerpt-characters");
const LISTING_CHARACTERS = limitValue("github-listing-characters");
const LISTING_COMMENTS = limitValue("github-listing-comments");

// GitHub's answers as the poller reads them, each with its validator (src/boundary.ts, T-27 (2)), which reads the fields
// the poller uses and no other, so a field GitHub adds or leaves out that the poller does not read changes nothing. A
// field GitHub may leave out, or give as null, may be undefined or null here. Times come as GitHub writes them, with a
// zone, and are given back as ISO times (`zonedTime`).

/** A GitHub account as an answer names it, by its login; GitHub gives null for a deleted one. */
type Account = { readonly login: string } | null;

/** The validator of an account that an answer names, or null. */
function accountOf(value: unknown, field: string): Account {
	return nullOr((account: unknown, place: string) => {
		const fields = object()(account, place);
		return { login: string(fields.get("login"), at(place, "login")) };
	})(value, field);
}

/** A repository as an answer names it, by its `owner/repo` name. */
type Repository = { readonly full_name: string };

/** The validator of a repository that an answer names. */
function repositoryOf(value: unknown, field: string): Repository {
	const fields = object()(value, field);
	return { full_name: repositoryName(fields.get("full_name"), at(field, "full_name")) };
}

/** An answer that names what GitHub made or found by its id: a comment the poller posted, an App, an installation. */
type Numbered = { readonly id: number };

/** The validator of an answer with an id. */
function numberedOf(value: unknown, field: string): Numbered {
	const fields = object()(value, field);
	return { id: githubNumber(fields.get("id"), at(field, "id")) };
}

/**
 * The validator of the repository's answer as a pass reads its visibility (A-026): GitHub's `private`, a boolean, which
 * src/integrations/github-outbound.ts reads as a typed value (R-229 review round 1, note 4).
 */
function visibilityOf(value: unknown, field: string): RepositoryAnswer {
	const fields = object()(value, field);
	return { private: boolean(fields.get("private"), at(field, "private")) };
}

type Comment = {
	id: number;
	body: string | null | undefined;
	created_at: string;
	html_url: string;
	issue_url: string;
	user: Account;
};

/** The validator of a comment of the repository's listing. */
function commentOf(value: unknown, field: string): Comment {
	const fields = object()(value, field);
	return {
		id: githubNumber(fields.get("id"), at(field, "id")),
		body: optional(nullOr(string))(fields.get("body"), at(field, "body")),
		created_at: zonedTime(fields.get("created_at"), at(field, "created_at")),
		html_url: string(fields.get("html_url"), at(field, "html_url")),
		issue_url: string(fields.get("issue_url"), at(field, "issue_url")),
		user: accountOf(fields.get("user"), at(field, "user")),
	};
}

type Pull = {
	number: number;
	state: string;
	title: string | undefined;
	body: string | null | undefined;
	/** The pull's author; GitHub gives null for a deleted account. */
	user: Account;
	/** Its refs are strings here; `pinnedRefs` checks them once the pull is one the poller hands on. */
	base: { sha: string; ref: string; repo: Repository };
	/** GitHub gives the head's repository as null once its fork is deleted. */
	head: { sha: string; repo: Repository | null };
};

/** The validator of a pull request. */
function pullOf(value: unknown, field: string): Pull {
	const fields = object()(value, field);
	const base = object()(fields.get("base"), at(field, "base"));
	const head = object()(fields.get("head"), at(field, "head"));
	return {
		number: githubNumber(fields.get("number"), at(field, "number")),
		state: string(fields.get("state"), at(field, "state")),
		title: optional(string)(fields.get("title"), at(field, "title")),
		body: optional(nullOr(string))(fields.get("body"), at(field, "body")),
		user: accountOf(fields.get("user"), at(field, "user")),
		base: {
			sha: string(base.get("sha"), at(field, "base.sha")),
			ref: string(base.get("ref"), at(field, "base.ref")),
			repo: repositoryOf(base.get("repo"), at(field, "base.repo")),
		},
		head: {
			sha: string(head.get("sha"), at(field, "head.sha")),
			repo: nullOr(repositoryOf)(head.get("repo"), at(field, "head.repo")),
		},
	};
}

type Issue = {
	number: number;
	state: string;
	title: string | undefined;
	body: string | null | undefined;
	repository_url: string;
	/** Present when the issue is a pull request, which the issue API lists too. */
	pull_request: object | undefined;
	created_at: string;
	html_url: string;
	user: Account;
};

/** The validator of an issue. */
function issueOf(value: unknown, field: string): Issue {
	const fields = object()(value, field);
	return {
		number: githubNumber(fields.get("number"), at(field, "number")),
		state: string(fields.get("state"), at(field, "state")),
		title: optional(string)(fields.get("title"), at(field, "title")),
		body: optional(nullOr(string))(fields.get("body"), at(field, "body")),
		repository_url: string(fields.get("repository_url"), at(field, "repository_url")),
		pull_request: optional(object())(fields.get("pull_request"), at(field, "pull_request")),
		created_at: zonedTime(fields.get("created_at"), at(field, "created_at")),
		html_url: string(fields.get("html_url"), at(field, "html_url")),
		user: accountOf(fields.get("user"), at(field, "user")),
	};
}

/** A comment of a thread as the poller looks for its own receipt: its id, its text and the App that posted it. */
type Receipt = {
	readonly id: number;
	readonly body: string | null | undefined;
	readonly performed_via_github_app: Numbered | null | undefined;
};

/** The validator of a comment of a thread, read for a receipt. */
function receiptOf(value: unknown, field: string): Receipt {
	const fields = object()(value, field);
	return {
		id: githubNumber(fields.get("id"), at(field, "id")),
		body: optional(nullOr(string))(fields.get("body"), at(field, "body")),
		performed_via_github_app: optional(nullOr(numberedOf))(
			fields.get("performed_via_github_app"),
			at(field, "performed_via_github_app"),
		),
	};
}

/** The validator of a login's permission on the repository, in GitHub's legacy levels. */
function permissionOf(value: unknown, field: string): { readonly permission: string } {
	const fields = object()(value, field);
	return { permission: string(fields.get("permission"), at(field, "permission")) };
}

/** The validator of an installation token, which `installationToken` refuses when it is missing. */
function tokenOf(value: unknown, field: string): { readonly token: string | undefined } {
	const fields = object()(value, field);
	return { token: optional(string)(fields.get("token"), at(field, "token")) };
}

// The comment ID, or `issue-<number>` for an issue body. `command` is absent when the body itself is the request.
type Trigger = { id: number | string; pr: number; actor: string; url: string; command?: string };
/**
 * One project's poll: its root, its folder of the poller's state, root's pin of its repository, which names it in every
 * API path (D-170), the installation token of that repository, and the App whose comments are the poller's own, from
 * root's settings file (T-03).
 */
type PassFields = {
	readonly root: string;
	readonly state: string;
	readonly pin: string;
	readonly token: string;
	readonly appId: number;
};
/**
 * A pass, with what it reads once and keeps in memory, never in a claim (R-058 Decision 8): the repository's visibility
 * (A-026) and whether each login it asked about can write to the repository (A-007).
 */
type Pass = PassFields & { readonly visibility: Visibility; readonly writers: Map<string, boolean> };

/** The pass of `fields`: the repository's visibility read once, from GitHub (A-026), and no login asked about yet. */
export async function projectPass(fields: PassFields): Promise<Pass> {
	const visibility = await readVisibility(() => api(`/repos/${fields.pin}`, fields.token, visibilityOf));
	return { ...fields, visibility, writers: new Map() };
}
/**
 * The mode of the readable copies and of the poll lock: the poller writes them, its group reads them (D-164). The
 * poller sets it on each file itself after the write, so a umask stricter than 0022, in its unit or in a manual run,
 * cannot leave the coordinator's account without its read (R-057 review round 3, note 1).
 */
const GROUP_READS = 0o640;

function mentionsLimen(body: string): boolean {
	let fence: string | undefined;
	for (const line of body.replace(/<!--[\s\S]*?(?:-->|$)/g, "").split("\n")) {
		const marker = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
		if (marker) {
			if (!fence) {
				fence = marker;
			} else if (marker[0] === fence[0] && marker.length >= fence.length) {
				fence = undefined;
			}
			continue;
		}
		if (fence || /^\s*>/.test(line) || /^( {4}|\t)/.test(line)) {
			continue;
		}
		const plain = line.replace(/`+[^`]*`+/g, "");
		if (/(^|\s)(?:@limen|\/limen)(?=$|[\s.,!?;:])/i.test(plain)) {
			return true;
		}
	}
	return false;
}

function sameRepo(repo: string, expected: string): boolean {
	return repo.toLowerCase() === expected.toLowerCase();
}

/**
 * `text` within `limit` characters: a longer one is cut there and ends with a line that names `label` and `link`, where
 * the whole is (T-10). Exported for the test of a claim's discussion, since its at most three listings of at most 3,500
 * characters each (`writersOnly`) keep a thread's discussion below its bound but for a few notice lines.
 */
export function boundedContext(text: string, limit: number, label: string, link: string): string {
	return text.length > limit ? `${text.slice(0, limit)}\n[${label} truncated; see ${link}]` : text;
}

const DOCTOR = "limen github doctor";
const reason = (cause: unknown) => (cause instanceof Error ? cause.message : String(cause));
/**
 * The network or GitHub's own state (T-02: transient, safe to retry at the timer's next run). `next` is the same poll:
 * `limen github doctor` checks only local settings, which are fine on a 429 or a 5xx (D-045 (5.2)).
 */
function networkFailure(message: string, cause?: unknown): LimenError {
	return new LimenError({ class: "transient", code: "GITHUB_NETWORK", message, next: "limen github poll", cause });
}

/**
 * When GitHub lets the poller retry, by its own order: the `retry-after` header (seconds, or an HTTP date), else, when
 * no request remains, the `x-ratelimit-reset` header (epoch seconds); undefined when it names no time.
 */
function retryTime(response: Response): Date | undefined {
	const after = response.headers.get("retry-after")?.trim();
	const reset = response.headers.get("x-ratelimit-reset")?.trim() ?? "";
	const spent = response.headers.get("x-ratelimit-remaining") === "0";
	let at = Number.NaN;
	if (after !== undefined) {
		at = /^\d+$/.test(after) ? Date.now() + Number(after) * 1000 : Date.parse(after);
	} else if (spent && /^\d+$/.test(reset)) {
		at = Number(reset) * 1000;
	}
	// A time past what a Date holds is no time either, so the message never fails on it.
	const date = new Date(at);
	return Number.isNaN(date.getTime()) ? undefined : date;
}

/** The network failure of a request GitHub answered with 429, a 5xx or a rate limit, with its retry time if it gives one. */
function retryLater(failure: string, response: Response): LimenError {
	const at = retryTime(response);
	return networkFailure(at === undefined ? failure : `${failure}; retry after ${at.toISOString()}`);
}
/** A missing or invalid setting or credential of the poller (T-02: environment); `limen github doctor` names it. */
function configFailure(message: string, cause?: unknown): LimenError {
	return new LimenError({ class: "environment", code: "GITHUB_CONFIG", message, next: DOCTOR, cause });
}

/**
 * A status GitHub answered that no other failure covers, such as 404 where the App needs an answer, or 422 (T-02:
 * environment, R-229 Decision 1): its message names the request and the status, and `limen github doctor` checks the
 * App's setup, which such an answer may point at.
 */
function apiFailure(message: string): LimenError {
	return new LimenError({ class: "environment", code: "GITHUB_API", message, next: DOCTOR });
}

/** GitHub answers an exceeded rate limit with 403 as well as 429, and T-02 puts a rate limit in class 3. */
function rateLimit403(response: Response): boolean {
	return (
		response.status === 403 &&
		(response.headers.get("x-ratelimit-remaining") === "0" || response.headers.has("retry-after"))
	);
}

/** How a message names a request to GitHub: its method and its path without the query. */
function requestName(method: string, path: string): string {
	return `GitHub ${method} ${path.split("?")[0]}`;
}

/** GitHub's answer to one request, of any status; a request that got none is the network's failure. */
async function answer(path: string, token: string, method: string, body?: object): Promise<Response> {
	return fetch(`${API}${path}`, {
		method,
		headers: {
			Authorization: `Bearer ${token}`,
			Accept: "application/vnd.github+json",
			"X-GitHub-Api-Version": "2022-11-28",
			...(body ? { "Content-Type": "application/json" } : {}),
		},
		...(body ? { body: JSON.stringify(body) } : {}),
		signal: AbortSignal.timeout(15_000),
	}).catch((cause: unknown) => {
		throw networkFailure(`${requestName(method, path)} failed: ${reason(cause)}`, cause);
	});
}

/**
 * The failure of the request `what`, which GitHub answered with a status that is no success (D-028): 429, a 5xx and a
 * 403 that is a rate limit are the network; 401 and any other 403 a credential; any other status GITHUB_API.
 */
function statusFailure(what: string, response: Response): LimenError {
	const failure = `${what} returned HTTP ${response.status}`;
	if (response.status === 429 || response.status >= 500) {
		return retryLater(failure, response);
	}
	if (rateLimit403(response)) {
		return retryLater(`${failure} (rate limit)`, response);
	}
	if (response.status === 401 || response.status === 403) {
		return configFailure(failure);
	}
	return apiFailure(failure);
}

/**
 * GitHub's successful answer `response` to the request `what`, as `validator` reads it, so an answer that does not
 * read is BAD_DATA, which names the request and the field (T-27 (2)). A body that ends early, or that stalls past the
 * request's time, is an answer the network did not bring, the same failure as a request that got none (`answer`).
 */
async function answerData<T>(what: string, response: Response, validator: Validator<T>): Promise<T> {
	const text = await response.text().catch((cause: unknown) => {
		throw networkFailure(`${what} failed while its answer was read: ${reason(cause)}`, cause);
	});
	return githubData(what, text, validator);
}

/**
 * The one request function (D-028): GitHub's successful answer to the request, as `answerData` reads it; any other
 * status fails as `statusFailure` says.
 */
async function api<T>(path: string, token: string, validator: Validator<T>, method = "GET", body?: object): Promise<T> {
	const response = await answer(path, token, method, body);
	if (!response.ok) {
		throw statusFailure(requestName(method, path), response);
	}
	return answerData(requestName(method, path), response, validator);
}

/**
 * GitHub's answer to a read, as `api` gives it, or undefined when GitHub answers HTTP 404, for a missing resource or a
 * hidden collaborator; either ends the handoff quietly. With `refused`, a 403 that is no rate limit is undefined too,
 * a listing the App's rights do not cover; a rate limit's 403 is the network's, as `statusFailure` says (D-028). The
 * status comes from the answer, never from an error's text.
 */
async function found<T>(path: string, token: string, validator: Validator<T>, refused = false): Promise<T | undefined> {
	const response = await answer(path, token, "GET");
	if (response.status === 404 || (refused && response.status === 403 && !rateLimit403(response))) {
		return undefined;
	}
	if (!response.ok) {
		throw statusFailure(requestName("GET", path), response);
	}
	return answerData(requestName("GET", path), response, validator);
}

async function installationToken(repo: string, jwt: string): Promise<string> {
	const installation = await api(`/repos/${repo}/installation`, jwt, numberedOf);
	const result = await api(`/app/installations/${installation.id}/access_tokens`, jwt, tokenOf, "POST", {
		repositories: [repo.split("/")[1]],
	});
	if (!result.token) {
		throw configFailure(`GitHub did not issue an installation token for ${repo}`);
	}
	return result.token;
}
/**
 * Refuses with GITHUB_CONFIG while a folder above the real path of `path`, up to `/`, is another account's than root's
 * and the poller's own, or its group or others can write it (src/platform/root-owned.ts), naming that folder; a part of
 * the path that is missing, or one the walk cannot read, refuses with `unreadable`, the words of a path the poller
 * cannot read, and what the walk found. The file itself is the caller's to judge (R-228 Change 1).
 */
function requirePrivateFolders(path: string, unreadable: string): void {
	let problem: RootOwnedProblem | undefined;
	try {
		const owners = [rootOwnedUid(), process.getuid?.() ?? -1];
		problem = rootOwnedProblem(path, rootOwnedTop(), { owners, start: "above" });
	} catch (cause) {
		throw configFailure(`${unreadable}: ${reason(cause)}`, cause);
	}
	if (problem?.kind === "missing") {
		throw configFailure(`${unreadable}: ${problem.text}`);
	}
	if (problem !== undefined) {
		throw configFailure(`unsafe owner or permissions on ${problem.part}`);
	}
}

/** The App's token for the App `appId` of root's settings, signed with its key, the setup's `app.pem` (T-03). */
async function appJwt(appId: number): Promise<string> {
	const path = appKeyFile();
	if (!isAbsolute(path)) {
		throw configFailure(`the App key ${path} is not an absolute path`);
	}
	// The folders first, so a part of the key's path that is missing is named, not the key (R-228 Change 3).
	requirePrivateFolders(path, `the App key ${path} is not readable`);
	const key = await stat(path).catch((cause: unknown) => {
		throw configFailure(`the App key ${path} is not readable: ${reason(cause)}`, cause);
	});
	if (key.uid !== process.getuid?.() || !key.isFile() || (key.mode & 0o077) !== 0) {
		throw configFailure("App key must be a mode-0600 regular file owned by the poller Unix user");
	}
	const now = Math.floor(Date.now() / 1000);
	const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
	const payload = Buffer.from(JSON.stringify({ iat: now - 60, exp: now + 540, iss: String(appId) })).toString(
		"base64url",
	);
	const signature = createSign("RSA-SHA256")
		.update(`${header}.${payload}`)
		.sign(await readFile(path))
		.toString("base64url");
	return `${header}.${payload}.${signature}`;
}

/** The text of a file of the poller's state, or undefined when there is none. */
async function stateText(path: string): Promise<string | undefined> {
	try {
		return await readFile(path, "utf8");
	} catch (error) {
		if (hasCode(error, "ENOENT")) {
			return undefined;
		}
		throw error;
	}
}

/**
 * The readable copy of `claim`: the claim without its outcome nonce (D-164), whose texts `limen github show` prints as
 * untrusted data (src/integrations/github-copy.ts).
 */
function readableText(claim: GithubClaim): string {
	return `${JSON.stringify({ ...claim, outcomeNonce: undefined })}\n`;
}

/** Writes `claim` twice in the poller's state, each whole: its own (0600), then the readable copy (0640, D-164). */
async function persist(state: string, claim: GithubClaim): Promise<void> {
	await atomicWrite(privateClaimPath(state, claim.id), `${JSON.stringify(claim)}\n`, { mode: 0o600 });
	await writeReadable(readableClaimPath(state, claim.id), readableText(claim));
}

/** Writes the readable copy `text` at `path`, then gives it 0640 itself, whatever the umask (`GROUP_READS`). */
async function writeReadable(path: string, text: string): Promise<void> {
	await atomicWrite(path, text, { mode: GROUP_READS });
	await chmod(path, GROUP_READS);
}

/**
 * Writes the readable copy of `claim` unless it holds that text already: a state of an older Limen has none (R-057
 * Migration), and a pass that ended between a claim's two writes left an older copy.
 */
async function keepReadable(state: string, claim: GithubClaim): Promise<void> {
	const text = readableText(claim);
	if ((await stateText(readableClaimPath(state, claim.id))) !== text) {
		await writeReadable(readableClaimPath(state, claim.id), text);
	}
}

/** The poller's own reply on `claim`'s thread that carries `marker`: a comment of the pass's App with that marker. */
async function existingReceipt(pass: Pass, claim: GithubClaim, marker: string): Promise<number | undefined> {
	for (let page = 1; ; page++) {
		const comments = await api(
			`/repos/${claim.repo}/issues/${claim.pr}/comments?per_page=${PAGE}&page=${page}`,
			pass.token,
			arrayOf(receiptOf),
		);
		const found = comments.find(
			(comment) => comment.performed_via_github_app?.id === pass.appId && comment.body?.includes(marker),
		);
		if (found) {
			return found.id;
		}
		if (comments.length < PAGE) {
			return undefined;
		}
	}
}

async function reply(
	pass: Pass,
	claim: GithubClaim,
	kind: "start" | "terminal" | "notice",
	body: string,
): Promise<void> {
	const field = kind === "start" ? "startComment" : kind === "terminal" ? "terminalComment" : "noticeComment";
	if (claim[field]) {
		return;
	}
	const marker = `<!-- limen-github ${claim.repo.toLowerCase()} ${claim.id} ${kind} -->`;
	const prior = await existingReceipt(pass, claim, marker);
	const posted =
		prior ??
		(
			await api(`/repos/${claim.repo}/issues/${claim.pr}/comments`, pass.token, numberedOf, "POST", {
				body: `${body}\n\n${marker}`,
			})
		).id;
	claim[field] = posted;
	await persist(pass.state, claim);
}

/**
 * The test seam of one pass over one held claim: the pass of `fields` (`projectPass`), then the claim's reconcile. It
 * reads authority from the private store too; a copy in the project is never an input.
 */
export async function reconcileGithubClaim(fields: PassFields, id: number | string): Promise<void> {
	const path = privateClaimPath(fields.state, id);
	const text = await stateText(path);
	if (text !== undefined) {
		await reconcile(await projectPass(fields), githubData(path, text, githubClaimOf));
	}
}

/**
 * The App's reply on a claim the poller refused (A-003): the reason its receipt holds, the rule, and that no job
 * started. The rule covers every request on such a pull, not reviews only (R-057 Decision 11 (b)).
 */
function refusalReply(claim: GithubClaim): string {
	return `Limen does not hand ${githubSubject(claim)} to the seat's coordinator: ${claim.receipt?.slice(POLLER_REFUSAL.length)}. A pull request from a fork is handed to the coordinator only when its author can write to the repository. No job was started.`;
}

/**
 * Brings `claim` up to date with the project and GitHub: the reply of a no-job answer or of a refusal, the start and
 * terminal replies of its job, or, with no job, the coordinator's answer, a retried handoff or an unconfirmed one.
 */
async function reconcile(pass: Pass, claim: GithubClaim): Promise<void> {
	const found = await matchedGithubJob(pass.root, claim);
	if (claim.receipt === "resolved") {
		await reply(pass, claim, "terminal", answerComment(claim, claim.answer ?? "No answer recorded."));
	} else if (claim.receipt?.startsWith(POLLER_REFUSAL)) {
		await reply(pass, claim, "terminal", refusalReply(claim));
	} else if (found) {
		await reconcileJob(pass, claim, found);
	} else {
		await reconcileWithoutJob(pass, claim);
	}
}

/** The receipts under which the coordinator may have answered the claim without a job (`github resolve`). */
function awaitsAnswer(claim: GithubClaim): boolean {
	return (
		claim.receipt === "prompt accepted" ||
		claim.receipt?.startsWith("handoff attempted; outcome unconfirmed") === true ||
		claim.receipt?.startsWith("pending: no matching job record") === true
	);
}

/**
 * A claim no job answers: the coordinator's no-job answer, a handoff retried once the coordinator was unavailable for
 * 30 s, and a notice once an accepted prompt has shown no job for `github-unconfirmed-seconds`.
 */
async function reconcileWithoutJob(pass: Pass, claim: GithubClaim): Promise<void> {
	if (awaitsAnswer(claim) && (await takeAnswer(pass, claim))) {
		return;
	}
	if (
		claim.receipt?.startsWith("pending: coordinator unavailable") &&
		Date.now() - Date.parse(claim.attemptedAt ?? "") > 30_000
	) {
		const binding = await readBinding(pass.root);
		if (binding && sameRepo(binding.repo, claim.repo) && sameRepo(pass.pin, claim.repo)) {
			await handoff(pass, binding, claim);
		}
	}
	if (
		(claim.receipt?.startsWith("handoff attempted; outcome unconfirmed") || claim.receipt === "prompt accepted") &&
		Date.now() - Date.parse(claim.attemptedAt ?? "") > limitMilliseconds("github-unconfirmed-seconds")
	) {
		claim.receipt = "pending: no matching job record; inspect coordinator before retry";
		await persist(pass.state, claim);
		await reply(
			pass,
			claim,
			"notice",
			`Limen request for ${githubSubject(claim)} is pending: handoff to the Herdr coordinator is unconfirmed and no job has been observed. Inspect it on its owning seat with limen github status; no job was started.`,
		);
	}
}

/** The pid and registration time by which `github resolve` names the coordinator that recorded a no-job answer. */
type Answerer = { readonly pid: number; readonly startedAt: string };

/** The validator of the coordinator a no-job answer names (R-131). */
function answererOf(value: unknown, field: string): Answerer {
	const fields = object(["pid", "startedAt"])(value, field);
	return {
		pid: numberIn({ integer: true, min: 1 })(fields.get("pid"), at(field, "pid")),
		startedAt: isoTime(fields.get("startedAt"), at(field, "startedAt")),
	};
}

/**
 * A no-job answer as `github resolve` writes it (src/integrations/github-claims.ts): the claim's repository and id, the
 * coordinator that recorded it, or the Herdr pane an older Limen wrote there, the claim's nonce and the answer.
 */
type NoJobAnswer = {
	readonly repo: string;
	readonly id: number | string;
	readonly coordinator: Answerer | string;
	readonly nonce: string;
	readonly answer: string;
};

/** The validator of a no-job answer (N7, T-27 (2)). */
function noJobAnswerOf(value: unknown, field: string): NoJobAnswer {
	const fields = object(["repo", "id", "coordinator", "nonce", "answer"])(value, field);
	return {
		repo: repositoryName(fields.get("repo"), at(field, "repo")),
		id: claimIdOf(fields.get("id"), at(field, "id")),
		coordinator: either(answererOf, string)(fields.get("coordinator"), at(field, "coordinator")),
		nonce: matching(HANDOFF_NONCE, "a handoff nonce")(fields.get("nonce"), at(field, "nonce")),
		answer: string(fields.get("answer"), at(field, "answer")),
	};
}

/**
 * The no-job answer that `github resolve` recorded for the claim in the project at `root`: undefined while there is
 * none, which `readJobFile` reads as an empty text, as it reads a file it does not take (A-028); an answer that does not
 * read throws BAD_DATA, which names its file and the field (N7, T-01).
 */
async function noJobAnswer(root: string, claim: GithubClaim): Promise<NoJobAnswer | undefined> {
	const path = join(githubDir(root), "outcomes", `${claim.id}.json`);
	const text = await readJobFile(path);
	return text === "" ? undefined : githubData(path, text, noJobAnswerOf);
}

/**
 * Takes the no-job answer that `github resolve` recorded for the claim when its nonce is the claim's and it names the
 * claim, root's pin and the project's live registered coordinator, by its pid and when it registered (R-131), and
 * replies with it; returns whether it did. An answer of an older Limen names a Herdr pane, which decides nothing.
 */
async function takeAnswer(pass: Pass, claim: GithubClaim): Promise<boolean> {
	const binding = await readBinding(pass.root);
	const outcome = await noJobAnswer(pass.root, claim);
	if (!binding || !claim.outcomeNonce || outcome?.nonce !== claim.outcomeNonce) {
		return false;
	}
	const repositoriesMatch =
		sameRepo(outcome.repo, claim.repo) && sameRepo(binding.repo, claim.repo) && sameRepo(pass.pin, claim.repo);
	const registration = await liveRegistration(pass.root);
	const { coordinator } = outcome;
	const byCoordinator =
		registration !== undefined &&
		typeof coordinator !== "string" &&
		coordinator.pid === registration.pid &&
		coordinator.startedAt === registration.startedAt;
	const requestMatches = repositoriesMatch && outcome.id === claim.id && byCoordinator;
	const usable = requestMatches && outcome.answer.trim() !== "" && outcome.answer.length <= GITHUB_ANSWER_MAX;
	if (!usable) {
		return false;
	}
	claim.answer = outcome.answer.trim();
	claim.receipt = "resolved";
	await persist(pass.state, claim);
	await reply(pass, claim, "terminal", answerComment(claim, claim.answer));
	return true;
}

/**
 * The claim's job, found: the job in the claim, its start reply, and once it ended its terminal reply, each built by
 * src/integrations/github-outbound.ts for the repository's visibility of the pass (A-026).
 */
async function reconcileJob(pass: Pass, claim: GithubClaim, found: FoundJob): Promise<void> {
	if (!claim.job || claim.receipt !== found.state) {
		claim.job = found.id;
		claim.branch = found.branch;
		claim.receipt = found.state;
		await persist(pass.state, claim);
	}
	await reply(pass, claim, "start", startComment(claim, found));
	if (!found.state || found.state === "running") {
		return;
	}
	const { job, result, log } = await finishedEvidence(pass.root, claim, found);
	await reply(pass, claim, "terminal", terminalComment(claim, job, { result, log }, pass.visibility));
}

/** The claim's job as `matchedGithubJob` finds it. */
type FoundJob = NonNullable<Awaited<ReturnType<typeof matchedGithubJob>>>;

/**
 * The `result` and the end of the `log` of the claim's finished job, read in its folder where `found` places it, since
 * retire may have moved the job to the job archive since it ended. When either read misses, the job is looked up once
 * more, in the job archive too, and read where that finds it, since a retire between the lookup and the reads moved
 * its folder (D-097 (4) (h)). Returns the reads with the job as last found, whose folder the reply names.
 */
async function finishedEvidence(
	root: string,
	claim: GithubClaim,
	found: FoundJob,
): Promise<{ readonly job: FoundJob; readonly result: string; readonly log: string }> {
	const read = async (job: FoundJob) => {
		const dir = join(root, job.archived ?? join(".limen/jobs", job.id));
		const [result, log] = await Promise.all([
			readJobFile(join(dir, "result")),
			readJobFile(join(dir, "log"), 65_536, true),
		]);
		return { job, result, log };
	};
	const first = await read(found);
	if (first.result !== "" && first.log !== "") {
		return first;
	}
	const again = await matchedGithubJob(root, claim);
	return again !== undefined && again.archived !== found.archived ? read(again) : first;
}

/** The test seam of one pass over one comment: the pass of `fields` (`projectPass`), then the comment's `accept`. */
export async function acceptGithubComment(fields: PassFields, binding: GithubBinding, comment: Comment): Promise<void> {
	await accept(await projectPass(fields), binding, comment);
}

/**
 * Whether `login` can write to the pinned repository, asked of GitHub once per login in a pass and kept with the pass
 * (R-058 Change 3). GitHub's collaborator permission gives the legacy level, in which maintain reads as write and
 * triage as read, so admin and write are the levels that write (R-057 Decision 6).
 */
async function authorized(pass: Pass, binding: GithubBinding, login: string): Promise<boolean> {
	const known = pass.writers.get(login);
	if (known !== undefined) {
		return known;
	}
	const permission = await found(
		`/repos/${binding.repo}/collaborators/${encodeURIComponent(login)}/permission`,
		pass.token,
		permissionOf,
	);
	const writes = Boolean(permission && ["admin", "write"].includes(permission.permission));
	pass.writers.set(login, writes);
	return writes;
}

/**
 * The open pull request or issue `pr` of the pinned repository that a comment names, or undefined when it is none of
 * them: a pull of another base repository, an issue of another repository, a closed one, one of another number.
 */
async function threadOf(binding: GithubBinding, pr: number, token: string): Promise<Pull | Issue | undefined> {
	// GitHub answers 404 on /pulls/<n> for an issue. The issue API also returns pull requests, so it re-checks.
	const pullPath = `/repos/${binding.repo}/pulls/${pr}`;
	const pull = await found(pullPath, token, pullOf);
	const issue = pull ? undefined : await found(`/repos/${binding.repo}/issues/${pr}`, token, issueOf);
	const thread = pull ?? issue;
	if (thread?.state !== "open" || thread.number !== pr) {
		return undefined;
	}
	if (pull) {
		if (!sameRepo(pull.base.repo.full_name, binding.repo)) {
			return undefined;
		}
		pinnedRefs(requestName("GET", pullPath), pull);
		return pull;
	}
	if (issue?.pull_request || !issue || !sameRepo(issue.repository_url, `${API}/repos/${binding.repo}`)) {
		return undefined;
	}
	return issue;
}

/**
 * Checks the refs of the open pull request `pull` of the pinned repository, as GitHub answered the request `what`,
 * which its claim pins: full SHA-1 commit ids for its head and its base, and a base branch of `PULL_REF`. One that
 * fails throws BAD_DATA, which names the request and the field (R-229 Decision 1); a pull the poller does not hand on
 * keeps its refs unread, as before.
 */
function pinnedRefs(what: string, pull: Pull): void {
	const refs = [
		["head.sha", pull.head.sha, commitId],
		["base.sha", pull.base.sha, commitId],
		["base.ref", pull.base.ref, pullRef],
	] as const;
	for (const [field, value, validator] of refs) {
		const checked = checkValue(what, value, validator, { field });
		if (checked instanceof LimenError) {
			throw checked;
		}
	}
}

/**
 * Why the poller refuses the request on `pull` itself (A-003), or undefined when it hands it on: its head lies in a
 * fork, or in a fork that was deleted (fail closed), and the pull's author cannot write to the repository. A review
 * runs the head's code, and only an author who can write vouches for it; the commenter's own right is checked before.
 */
async function forkRefusal(pass: Pass, binding: GithubBinding, pull: Pull): Promise<string | undefined> {
	const head = pull.head.repo?.full_name;
	if (head !== undefined && sameRepo(head, pull.base.repo.full_name)) {
		return undefined;
	}
	const author = pull.user?.login;
	if (author !== undefined && (await authorized(pass, binding, author))) {
		return undefined;
	}
	const fork = head === undefined ? "a fork that was deleted" : `the fork ${head}`;
	return `its head is in ${fork}, and its author ${author ?? "(a deleted account)"} cannot write to ${binding.repo}`;
}

async function accept(pass: Pass, binding: GithubBinding, comment: Comment): Promise<void> {
	if (
		!comment.body ||
		!mentionsLimen(comment.body) ||
		!comment.user ||
		Date.parse(comment.created_at) < Date.parse(binding.connectedAt)
	) {
		return;
	}
	const pr = Number(/\/issues\/(\d+)$/.exec(comment.issue_url)?.[1]);
	if (!Number.isSafeInteger(pr) || pr < 1) {
		return;
	}
	if (!(await authorized(pass, binding, comment.user.login))) {
		return;
	}
	const thread = await threadOf(binding, pr, pass.token);
	if (thread === undefined) {
		return;
	}
	const refusal = "base" in thread ? await forkRefusal(pass, binding, thread) : undefined;
	await request(
		pass,
		binding,
		{ id: comment.id, pr, actor: comment.user.login, url: comment.html_url, command: comment.body },
		thread,
		refusal,
	);
}

// The body as first read decides: an open issue, not a pull request, opened after connect by a write-or-higher author. The title never counts.
async function acceptIssue(pass: Pass, binding: GithubBinding, issue: Issue): Promise<void> {
	if (
		issue.pull_request ||
		issue.state !== "open" ||
		!issue.body ||
		!mentionsLimen(issue.body) ||
		!issue.user ||
		Date.parse(issue.created_at) < Date.parse(binding.connectedAt)
	) {
		return;
	}
	if (!sameRepo(issue.repository_url, `${API}/repos/${binding.repo}`)) {
		return;
	}
	if (!(await authorized(pass, binding, issue.user.login))) {
		return;
	}
	await request(
		pass,
		binding,
		{ id: `issue-${issue.number}`, pr: issue.number, actor: issue.user.login, url: issue.html_url },
		issue,
	);
}

/**
 * The claim of `trigger`: the one the poller holds, reconciled, or a new one, handed to the coordinator unless the
 * poller refused it (`refusal`), whose reply reconcile posts.
 */
async function request(
	pass: Pass,
	binding: GithubBinding,
	trigger: Trigger,
	thread: Pull | Issue,
	refusal?: string,
): Promise<void> {
	const path = privateClaimPath(pass.state, trigger.id);
	const held = await stateText(path);
	const claim =
		held === undefined
			? await newClaim(pass, binding, trigger, thread, refusal)
			: githubData(path, held, githubClaimOf);
	if (claim.receipt || claim.job) {
		await reconcile(pass, claim);
		return;
	}
	await handoff(pass, binding, claim);
}

/**
 * Makes the claim of `trigger` with the thread's bounded, untrusted context and a fresh outcome nonce, and writes it,
 * its own copy first, before any handoff; a refused one carries its reason as its receipt.
 */
async function newClaim(
	pass: Pass,
	binding: GithubBinding,
	trigger: Trigger,
	thread: Pull | Issue,
	refusal: string | undefined,
): Promise<GithubClaim> {
	const pull = "base" in thread ? thread : undefined;
	const pr = trigger.pr;
	const link = `https://github.com/${binding.repo}/${pull ? "pull" : "issues"}/${pr}`;
	const excerpt = await discussionOf(pass, binding, trigger, pull !== undefined, link);
	// The title and the body are the thread's author's text, kept only when that author can write (A-007).
	const author = thread.user?.login;
	const writes = author !== undefined && (await authorized(pass, binding, author));
	const claim: GithubClaim = {
		repo: binding.repo,
		id: trigger.id,
		pr,
		actor: trigger.actor,
		url: trigger.url,
		...(pull ? { base: pull.base.sha, baseRef: pull.base.ref, head: pull.head.sha } : { kind: "issue" as const }),
		title: writes
			? boundedContext(thread.title ?? "", TITLE_CHARACTERS, pull ? "PR title" : "Issue title", link)
			: WITHHELD_TITLE,
		body: writes
			? boundedContext(thread.body ?? "", BODY_CHARACTERS, pull ? "PR body" : "Issue body", link)
			: WITHHELD_BODY,
		discussion: boundedContext(excerpt, DISCUSSION_CHARACTERS, "Discussion", link),
		outcomeNonce: randomBytes(HANDOFF_NONCE_BYTES).toString("hex"),
		...(trigger.command === undefined
			? {}
			: { command: boundedContext(trigger.command, COMMENT_CHARACTERS, "Triggering comment", trigger.url) }),
		...(refusal === undefined ? {} : { receipt: `${POLLER_REFUSAL}${refusal}` }),
	};
	// The poller's own claim is the authority, written before the handoff; the readable copy follows it (D-164).
	await atomicWrite(privateClaimPath(pass.state, claim.id), `${JSON.stringify(claim)}\n`, {
		exclusive: true,
		mode: 0o600,
	});
	await atomicWrite(readableClaimPath(pass.state, claim.id), readableText(claim), { mode: 0o640 });
	return claim;
}

/** The fixed lines a claim keeps in place of the title and the body of a thread whose author cannot write (A-007). */
const WITHHELD_TITLE = "[title withheld: its author cannot write to the repository]";
const WITHHELD_BODY = "[body withheld: its author cannot write to the repository]";

/** A comment, review comment or review of a thread as GitHub lists it. */
type DiscussionEntry = { id: number; body: string | null | undefined; user: Account };

/** The validator of an entry of a thread's discussion. */
function discussionEntryOf(value: unknown, field: string): DiscussionEntry {
	const fields = object()(value, field);
	return {
		id: githubNumber(fields.get("id"), at(field, "id")),
		body: optional(nullOr(string))(fields.get("body"), at(field, "body")),
		user: accountOf(fields.get("user"), at(field, "user")),
	};
}

/**
 * The thread's discussion from GitHub: its comments, and for a pull its review comments and reviews, each kept only
 * when its author can write to the repository (A-007), so a comment by anyone else, or by a deleted account, never
 * reaches the coordinator or the job; one line at the end counts the entries left out.
 */
async function discussionOf(
	pass: Pass,
	binding: GithubBinding,
	trigger: Trigger,
	pull: boolean,
	link: string,
): Promise<string> {
	const discussion: string[] = [];
	let withheld = 0;
	for (const endpoint of [
		`/repos/${binding.repo}/issues/${trigger.pr}/comments`,
		...(pull
			? [`/repos/${binding.repo}/pulls/${trigger.pr}/comments`, `/repos/${binding.repo}/pulls/${trigger.pr}/reviews`]
			: []),
	]) {
		const listing = `${endpoint}?per_page=${LISTING_COMMENTS}`;
		// A pull's review comments and reviews may lie outside the App's rights, which is a line of the discussion; the
		// issue's own comments never do, so any failure of theirs is the accept's.
		const entries = endpoint.includes("/issues/")
			? await api(listing, pass.token, arrayOf(discussionEntryOf))
			: await found(listing, pass.token, arrayOf(discussionEntryOf), true);
		if (entries === undefined) {
			discussion.push(`[${endpoint.split("/").at(-1)} unavailable via App; see ${link}]`);
			continue;
		}
		const others = endpoint.includes("/issues/") ? entries.filter((entry) => entry.id !== trigger.id) : entries;
		const kept = await writersOnly(pass, binding, others, link, endpoint.split("/").at(-1) ?? endpoint);
		discussion.push(...kept.lines);
		withheld += kept.withheld;
		if (entries.length === LISTING_COMMENTS) {
			discussion.push(`[More ${endpoint.split("/").at(-1)} may exist; first ${LISTING_COMMENTS} fetched at ${link}]`);
		}
	}
	if (withheld > 0) {
		discussion.push(
			`[${withheld} ${withheld === 1 ? "entry" : "entries"} by authors who cannot write to the repository left out]`,
		);
	}
	return discussion.join("\n");
}

/**
 * The lines of `entries` of one listing, `kind`, whose authors can write, each cut at `EXCERPT_CHARACTERS`, until they
 * hold `LISTING_CHARACTERS`, and how many entries were left out because their author cannot write or is a deleted
 * account.
 */
async function writersOnly(
	pass: Pass,
	binding: GithubBinding,
	entries: readonly DiscussionEntry[],
	link: string,
	kind: string,
): Promise<{ readonly lines: string[]; readonly withheld: number }> {
	const lines: string[] = [];
	let withheld = 0;
	let used = 0;
	for (const entry of entries) {
		const login = entry.user?.login;
		if (login === undefined || !(await authorized(pass, binding, login))) {
			withheld += 1;
			continue;
		}
		const body = entry.body ?? "";
		const cut = body.length > EXCERPT_CHARACTERS ? " [comment excerpt truncated]" : "";
		const line = `${login}: ${body.slice(0, EXCERPT_CHARACTERS)}${cut}`;
		if (used + line.length > LISTING_CHARACTERS) {
			lines.push(`[Further ${kind} omitted; see ${link}]`);
			break;
		}
		lines.push(line);
		used += line.length;
	}
	return { lines, withheld };
}

/**
 * The receipt of a handoff Herdr did not confirm: its outcome and the start of Herdr's own words `said`, for the person
 * who inspects the claim (T-10).
 */
export function unconfirmedReceipt(said: string): string {
	return `handoff attempted; outcome unconfirmed (${said.trim().slice(0, limitValue("github-receipt-characters"))})`;
}

async function handoff(pass: Pass, binding: GithubBinding, claim: GithubClaim): Promise<void> {
	claim.outcomeNonce ??= randomBytes(HANDOFF_NONCE_BYTES).toString("hex");
	claim.attemptedAt = new Date().toISOString();
	claim.receipt = "pending: coordinator unavailable";
	await persist(pass.state, claim);
	// The CLI runs as the coordinator's account, which reaches its Herdr client; the launcher reads its final line, and
	// a run with no valid final line counts as failed (T-26 (4)).
	const as = {
		cli: limenCli(),
		user: binding.user,
		timeout: 20_000,
	};
	const ensure = runLimen(["github", "ensure", pass.root], as);
	if (ensure.outcome.class !== "ok") {
		await reply(
			pass,
			claim,
			"notice",
			`Limen could not reach the registered Herdr coordinator for ${githubSubject(claim)}. The request remains pending on its owning seat (limen github status there). No job was started.`,
		);
		return;
	}
	// Record an ambiguous attempt before invoking Herdr. Never blindly prompt twice after this point.
	claim.receipt = "handoff attempted; outcome unconfirmed";
	await persist(pass.state, claim);
	const delivered = runLimen(["github", "deliver", pass.root, String(claim.id), claim.outcomeNonce], as);
	if (delivered.outcome.class !== "ok") {
		// The receipt keeps Herdr's own words from the failure's message, for the person who inspects the claim.
		const { stderr } = delivered.output;
		claim.receipt = /(?:bare.shell|not an available shell|agent_not_found|target_not_found)/i.test(stderr)
			? "pending: coordinator unavailable (Herdr refused prompt before acceptance)"
			: unconfirmedReceipt(stderr || delivered.error?.message || "unavailable");
		await persist(pass.state, claim);
		await reply(
			pass,
			claim,
			"notice",
			`Limen could not confirm delivery to the Herdr coordinator for ${githubSubject(claim)}. The request remains pending for inspection on its owning seat (limen github status there). No job was started.`,
		);
		return;
	}
	claim.receipt = "prompt accepted";
	await persist(pass.state, claim);
	await reconcile(pass, claim);
}

/** The issue cursor of the poller's state: the number of the last issue read, 0 before the first, and when GitHub made it. */
type IssueCursor = { number: number; createdAt: string };

/** The validator of the issue cursor. */
function issueCursorOf(value: unknown, field: string): IssueCursor {
	const fields = object(["number", "createdAt"])(value, field);
	return {
		number: numberIn({ integer: true, min: 0 })(fields.get("number"), at(field, "number")),
		createdAt: zonedTime(fields.get("createdAt"), at(field, "createdAt")),
	};
}

// Issue bodies keep their own cursor: the creation time and number of the last issue read. A failed read leaves it in place.
// `since` filters on update time, never earlier than creation, so every issue opened after the cursor is listed again.
export async function pollGithubIssues(pass: Pass, binding: GithubBinding): Promise<void> {
	const cursorPath = join(pass.state, "issue-cursor.json");
	const text = await stateText(cursorPath);
	const cursor =
		text === undefined ? { number: 0, createdAt: binding.connectedAt } : githubData(cursorPath, text, issueCursorOf);
	const since = new Date(Date.parse(cursor.createdAt) - 1000).toISOString().replace(/\.\d{3}Z$/, "Z");
	for (let page = 1; ; page++) {
		const issues = await api(
			`/repos/${binding.repo}/issues?state=all&sort=created&direction=asc&since=${encodeURIComponent(since)}&per_page=${PAGE}&page=${page}`,
			pass.token,
			arrayOf(issueOf),
		);
		for (const issue of issues) {
			const created = Date.parse(issue.created_at);
			const mark = Date.parse(cursor.createdAt);
			if (created < mark || (created === mark && issue.number <= cursor.number)) {
				continue;
			}
			await acceptIssue(pass, binding, issue);
			cursor.number = issue.number;
			cursor.createdAt = issue.created_at;
			await atomicWrite(cursorPath, `${JSON.stringify(cursor)}\n`, { mode: 0o600 });
		}
		if (issues.length < PAGE) {
			break;
		}
	}
}

/** The comment cursor of the poller's state: the id of the last comment read, 0 before the first, and when GitHub made it. */
type CommentCursor = { id: number; createdAt: string };

/** The validator of the comment cursor. */
function commentCursorOf(value: unknown, field: string): CommentCursor {
	const fields = object(["id", "createdAt"])(value, field);
	return {
		id: numberIn({ integer: true, min: 0 })(fields.get("id"), at(field, "id")),
		createdAt: zonedTime(fields.get("createdAt"), at(field, "createdAt")),
	};
}

// Keep a durable cursor of comments, with one second overlap for comments sharing a GitHub timestamp.
async function pollComments(pass: Pass, binding: GithubBinding): Promise<void> {
	const cursorPath = join(pass.state, "cursor.json");
	const text = await stateText(cursorPath);
	const cursor =
		text === undefined ? { id: 0, createdAt: binding.connectedAt } : githubData(cursorPath, text, commentCursorOf);
	const since = new Date(Math.max(Date.parse(binding.connectedAt), Date.parse(cursor.createdAt) - 1000))
		.toISOString()
		.replace(/\.\d{3}Z$/, "Z");
	for (let page = 1; ; page++) {
		const comments = await api(
			`/repos/${binding.repo}/issues/comments?sort=created&direction=asc&since=${encodeURIComponent(since)}&per_page=${PAGE}&page=${page}`,
			pass.token,
			arrayOf(commentOf),
		);
		for (const comment of comments) {
			if (comment.id <= cursor.id) {
				continue;
			}
			await accept(pass, binding, comment);
			cursor.id = comment.id;
			cursor.createdAt = comment.created_at;
			await atomicWrite(cursorPath, `${JSON.stringify(cursor)}\n`, { mode: 0o600 });
		}
		if (comments.length < PAGE) {
			break;
		}
	}
}

/** A project the pass polls: its root, its folder of the poller's state, root's pin and its binding (D-170). */
type Project = { readonly root: string; readonly state: string; readonly pin: string; readonly binding: GithubBinding };

/**
 * What validate found for one registered project: one to poll, a skip with the line that says why (no line for a
 * project with no binding or a path that is not normal), or the failure of its checks, reported in its turn.
 */
type Planned =
	| { readonly root: string; readonly poll: Project }
	| { readonly root: string; readonly skip?: string }
	| { readonly root: string; readonly failed: unknown };

/**
 * A pass as validate planned it: the App's token for the pass, root's settings it read, and each registered project in
 * the registry's order.
 */
type Plan = { readonly jwt: string; readonly settings: GithubSettings; readonly projects: readonly Planned[] };

/** One project's failure: what it threw and the failure it stands for. */
type Failure = { readonly thrown: unknown; readonly failure: LimenError };

/** Refuses a folder of the poller's state that is no folder, not the poller's, group-writable or open to others. */
function ownFolder(path: string, info: Stats): void {
	if (!info.isDirectory() || info.uid !== process.getuid?.() || (info.mode & 0o027) !== 0) {
		throw configFailure(
			`unsafe poller state folder ${path}: it must be a folder the poller owns, with no write for its group and nothing for others`,
		);
	}
}

/**
 * Root's pin in the project's folder of the poller's state, after that folder's check (`ownFolder`), or undefined
 * while there is no folder or no pin: the setup makes the folder when root pins the project (D-170).
 */
async function pinOf(state: string): Promise<string | undefined> {
	let info: Stats;
	try {
		info = await stat(state);
	} catch (error) {
		if (hasCode(error, "ENOENT")) {
			return undefined;
		}
		throw error;
	}
	ownFolder(state, info);
	return readPin(state);
}

/**
 * What the pass does with the registered project `root`, read and written nowhere: its github switch (R-044), its
 * binding, and root's pin, which must name the repository the binding names before any API call (D-170, A-063); a
 * failure of its checks is the project's (`orProjectFailure`).
 */
async function planned(root: string, stateRoot: string): Promise<Planned> {
	const plan = await orProjectFailure(() => projectPlan(root, stateRoot));
	return "failed" in plan ? { root, failed: plan.failed } : plan.done;
}

/** The checks of `planned` for the registered project `root`, which throw a failure of the project's. */
async function projectPlan(root: string, stateRoot: string): Promise<Planned> {
	if (resolve(root) !== root) {
		return { root };
	}
	// One project's switch does not stop the others (R-044 Decision 5). The switch is the published copy's, which the
	// poller's account reads as every account does (R-137). A limits file it cannot read throws LIMITS_UNREADABLE
	// (src/project/limits.ts), and a project with no copy NO_PUBLISHED_COPY: the project's failure, never a project
	// switched off.
	if (!moduleOn(root, "github")) {
		return { root, skip: "skipped: the github module is off in this project" };
	}
	const binding = await readBinding(root);
	if (!binding) {
		return { root };
	}
	const state = projectState(root, stateRoot);
	const pin = await pinOf(state);
	if (pin === undefined) {
		return { root, skip: `skipped: root has pinned no repository for it (${SETUP} --pin ${root} <owner/repo>)` };
	}
	if (!sameRepo(pin, binding.repo)) {
		return { root, skip: `skipped: its binding names ${binding.repo}, and root's pin names ${pin}` };
	}
	return { root, poll: { root, state, pin, binding } };
}

/**
 * What `work`, the checks or the poll of one registered project, gives (`done`), or what it threw (`failed`): the
 * pass names a project's failure on its line in its turn and goes on to the other projects (R-044 Decision 5), then
 * fails with the most severe one's class, code and next (D-028), a defect's internal class included, so no failure is
 * lost and one project's stops no other.
 */
async function orProjectFailure<T>(
	work: () => Promise<T>,
): Promise<{ readonly done: T } | { readonly failed: unknown }> {
	try {
		return { done: await work() };
	} catch (error) {
		return { failed: error };
	}
}

/**
 * The root of the poller's state, checked: absolute, a folder the poller owns at 0700 or 0710, so the limen-github
 * group traverses to its project's folder and lists no other project's (R-057 Decision 3), with safe parents.
 */
async function checkedStateRoot(): Promise<string> {
	const stateRoot = pollerStateRoot();
	if (!isAbsolute(stateRoot)) {
		throw configFailure(`the poller state directory ${stateRoot} is not an absolute path`);
	}
	// The folders first, so a part of the state's path that is missing is named, not the state (R-228 Change 3).
	requirePrivateFolders(stateRoot, `the poller state directory ${stateRoot} is not readable`);
	const info = await stat(stateRoot).catch((cause: unknown) => {
		throw configFailure(`the poller state directory ${stateRoot} is not readable: ${reason(cause)}`, cause);
	});
	const mode = info.mode & 0o777;
	if (!info.isDirectory() || info.uid !== process.getuid?.() || (mode !== 0o700 && mode !== 0o710)) {
		throw configFailure(`the poller state directory ${stateRoot} must be a folder the poller owns, mode 0700 or 0710`);
	}
	return stateRoot;
}

/**
 * The poller's settings, checked: its own account, not root's, root's settings file (GITHUB_SETTINGS when it cannot be
 * used, T-03), the worker's account apart from its own, and its code, which the worker's account cannot write.
 */
async function checkedSettings(): Promise<GithubSettings> {
	if (process.getuid?.() === 0) {
		throw configFailure("github poll runs on the isolated poller account, never as root");
	}
	const settings = await pollerSettings();
	if (process.getuid?.() === settings.workerUid) {
		throw configFailure("poller and workers must have different Unix users");
	}
	const modulePath = await realpath(fileURLToPath(import.meta.url));
	const file = await stat(modulePath);
	if ((file.mode & 0o022) !== 0 || file.uid === settings.workerUid) {
		throw configFailure("poller code must not be writable by the worker account");
	}
	requirePrivateFolders(modulePath, `the poller's code ${modulePath} is not readable`);
	return settings;
}

/** The validate of a pass (T-38 (1)): settings, the state's root, the App's token and each project; no write. */
async function checkedPass(): Promise<Plan> {
	const settings = await checkedSettings();
	const stateRoot = await checkedStateRoot();
	const jwt = await appJwt(settings.appId);
	const registry = settings.projectsFile;
	const listed = await readFile(registry, "utf8").catch((cause: unknown) => {
		throw configFailure(`the projects file ${registry} is not readable: ${reason(cause)}`, cause);
	});
	const projects: Planned[] = [];
	for (const root of new Set(listed.split("\n").filter(Boolean))) {
		projects.push(await planned(root, stateRoot));
	}
	return { jwt, settings, projects };
}

/**
 * Gives the project's folder of the poller's state and its claim folders the modes D-164 sets, on each pass, so a
 * state an older Limen made at 0700 has them after one pass (R-057 Migration): the folder and `readable/` 0750 for the
 * limen-github group, `claims/` 0700. A folder that fails `ownFolder` fails the project.
 */
async function ownState(state: string): Promise<void> {
	ownFolder(state, await stat(state));
	await chmod(state, 0o750);
	for (const [folder, mode] of [
		[privateFolder(state), 0o700],
		[readableFolder(state), 0o750],
	] as const) {
		await mkdir(folder, { recursive: true, mode });
		ownFolder(folder, await stat(folder));
		await chmod(folder, mode);
	}
}

/**
 * Runs `operation` under the poll lock of the project whose folder of the poller's state is `state`: one poll of a
 * project at a time (A-018). The lock of a poller that died is taken over, a live one is waited for at most 60 s. It
 * lives in the poller's state at 0640, so `github disconnect` waits for a poll by reading it (D-164).
 */
function withPollLock<T>(state: string, operation: () => Promise<T>): Promise<T> {
	const lock = pollLock(state);
	return withLock(
		lock,
		async () => {
			// The lock module opens the file with this mode, which the umask can narrow; the group's read is set here.
			await chmod(lockPath(lock), GROUP_READS);
			return operation();
		},
		{ fileMode: GROUP_READS },
	);
}

/** Reconciles each claim the poller holds for root's pinned repository, its readable copy brought up to date first. */
async function reconcileHeld(pass: Pass): Promise<void> {
	const claims = privateFolder(pass.state);
	for (const entry of await readdir(claims)) {
		if (!entry.endsWith(".json") || claimId(entry.slice(0, -5)) === undefined) {
			continue;
		}
		const claim = githubData(join(claims, entry), await readFile(join(claims, entry), "utf8"), githubClaimOf);
		if (sameRepo(claim.repo, pass.pin)) {
			await keepReadable(pass.state, claim);
			await reconcile(pass, claim);
		}
	}
}

/**
 * One project's poll under its lock, with the App's token and root's settings of the pass: the repository's visibility,
 * whose failed read goes to `out` on the project's line (A-026, T-01), the claims it holds, then new comments and
 * issues since its cursors.
 */
async function pollProject({ root, state, pin, binding }: Project, plan: Plan, out: CommandText): Promise<void> {
	if ((await readBinding(root))?.connectedAt !== binding.connectedAt) {
		return; // disconnect won the race
	}
	const identity = spawnSync("id", ["-u", binding.user], { encoding: "utf8" });
	const groups = spawnSync("id", ["-nG", binding.user], { encoding: "utf8" });
	if (
		identity.status !== 0 ||
		Number(identity.stdout.trim()) !== plan.settings.workerUid ||
		groups.status !== 0 ||
		/\b(?:sudo|wheel|admin)\b/.test(groups.stdout)
	) {
		// The refusal `limen github connect` gives the same account (src/integrations/github-coordinator.ts).
		throw refused(
			"GITHUB_PRIVILEGED",
			"registered coordinator has unsafe Unix privileges; disconnect until its sudo access is removed",
		);
	}
	const token = await installationToken(pin, plan.jwt); // a token scoped to root's pinned repository only (D-170)
	const pass = await projectPass({ root, state, pin, token, appId: plan.settings.appId });
	if (pass.visibility.unread !== undefined) {
		out.diagnostic(
			`${root}: the visibility of ${pin} is unknown, so its comments carry Limen's fields only: ${pass.visibility.unread}`,
		);
	}
	// Every API path and every new claim names root's pin; the binding gives the coordinator and the connect time.
	const pinned: GithubBinding = { ...binding, repo: pin };
	await reconcileHeld(pass);
	await pollComments(pass, pinned);
	await pollGithubIssues(pass, pinned);
}

/**
 * The apply of a pass: each project in its turn, a skip as its line, a project that failed validate or its poll as its
 * line on stderr, and a project to poll with the modes of its state set first, under its lock. Returns the failures.
 */
async function pollProjects(plan: Plan, out: CommandText): Promise<Failure[]> {
	const failures: Failure[] = [];
	const failed = (root: string, thrown: unknown) => {
		out.diagnostic(`${root}: ${reason(thrown)}`);
		failures.push({ thrown, failure: failureOf(thrown) });
	};
	for (const entry of plan.projects) {
		if ("failed" in entry) {
			failed(entry.root, entry.failed);
		} else if ("poll" in entry) {
			const { poll } = entry;
			const polled = await orProjectFailure(async () => {
				await ownState(poll.state);
				await withPollLock(poll.state, () => pollProject(poll, plan, out));
			});
			if ("failed" in polled) {
				failed(entry.root, polled.failed);
			}
		} else if (entry.skip !== undefined) {
			out.line(`${entry.root}: ${entry.skip}`);
		}
	}
	return failures;
}

/**
 * One polling pass over every registered project, through the runner of T-38 (D-070): its validate checks the
 * poller's settings, the root of its state and each project's switch, binding and root's pin, writing nothing; its
 * apply polls each project that passed, under that project's lock. A project's failure goes to `out` on its own line
 * and the pass goes on; then the most severe failure (the highest exit code) fails the poll, with its class, code and
 * next (D-028), after the apply, so a project's refusal keeps its own class.
 */
export async function pollGithub(out: CommandText): Promise<void> {
	let total = 0;
	const failures = await runOperation<Plan, Failure[]>({
		validate: async () => {
			const plan = await checkedPass();
			total = plan.projects.length;
			return plan;
		},
		apply: (plan) => pollProjects(plan, out),
	});
	const [worst] = failures.toSorted((a, b) => EXIT_CODES[b.failure.class] - EXIT_CODES[a.failure.class]);
	if (worst) {
		// The thrown value is the cause, so an internal error keeps its own stack.
		throw new LimenError({
			class: worst.failure.class,
			code: worst.failure.code,
			message: `github poll failed for ${failures.length} of ${total} projects, each on its line above`,
			next: worst.failure.next,
			cause: worst.thrown,
		});
	}
}
