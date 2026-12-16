import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { SHA1_ID } from "../git-names.ts";
import { everRan } from "../job/job.ts";
import { type ArchivedJob, archivedJobs, jobFolders, readJobFile, readRecord } from "../job/record.ts";
import type { Guarded } from "../lock.ts";
import { environmentError, type Refusal, refused } from "../outcome.ts";
import { hasCode } from "../system-error.ts";
import { pollerStateRoot, SETUP } from "./github-settings.ts";

/** Random bytes in the poller's handoff nonce; its hex text is twice as long. */
export const HANDOFF_NONCE_BYTES = 24;
export const HANDOFF_NONCE = new RegExp(`^[0-9a-f]{${HANDOFF_NONCE_BYTES * 2}}$`);

/**
 * A project's binding of its origin's repository to the account of its coordinator. It names no coordinator: the
 * project's registration does (src/runtime/coordinator-registration.ts), and the pane an older connect wrote here is
 * ignored on read and left out at the next connect (R-131, A-061).
 */
export type GithubBinding = { repo: string; user: string; connectedAt: string };
export const githubDir = (root: string) => join(root, ".limen/github");
export const bindingPath = (root: string) => join(githubDir(root), "binding.json");
// A comment claim is named by its comment ID, an issue body claim by `issue-<number>`; the two never share a name.
export const claimId = (text: string): number | string | undefined =>
	/^\d+$/.test(text) ? Number(text) : /^issue-\d+$/.test(text) ? text : undefined;

// The paths of the poller's state (T-25 (1)): the poller, the coordinator's commands, the doctor and the setup use only
// these, below the state's root, a constant of src/integrations/github-settings.ts. The poller's account owns it; the
// limen-github group may read a project's folder and write nothing there (D-164).
/** A project's folder of the poller's state: the SHA-256 of its root, as the setup names it too. */
export const projectState = (root: string, stateRoot = pollerStateRoot()): string =>
	join(stateRoot, createHash("sha256").update(root).digest("hex"));
/** The folder of the poller's own claims, which its account alone reads (0700). */
export const privateFolder = (state: string): string => join(state, "claims");
/** The poller's own claim, with its outcome nonce: its account alone reads it (0600 in a 0700 folder). */
export const privateClaimPath = (state: string, id: number | string): string =>
	join(privateFolder(state), `${id}.json`);
/** The folder of the claims' readable copies, a sibling of the poller's own `claims/` (R-057 Decision 4). */
export const readableFolder = (state: string): string => join(state, "readable");
/** The copy of a claim without its nonce that the coordinator's account reads (0640 in a 0750 folder, D-164). */
export const readableClaimPath = (state: string, id: number | string): string =>
	join(readableFolder(state), `${id}.json`);
/** Root's pin of the project's repository, `owner/repo`, which only the setup writes (D-170). */
export const pinPath = (state: string): string => join(state, "repo");
/** The lock of one poll of the project, which `github disconnect` waits for by reading it (A-018, D-164). */
export const pollLock = (state: string): Guarded => ({ file: join(state, "poll") });

/** An `owner/repo` name as GitHub gives it, and as `binding.json` and root's pin hold it; the setup takes a pin in it. */
export const REPOSITORY = /^[\w.-]+\/[\w.-]+$/;

/**
 * Root's pin of the repository of the project whose folder of the poller's state is `state` (D-170), or undefined
 * while root has pinned none. A pin that holds no `owner/repo` is the seat's failure (GITHUB_PIN, exit 4).
 */
export async function readPin(state: string): Promise<string | undefined> {
	let text: string;
	try {
		text = await readFile(pinPath(state), "utf8");
	} catch (error) {
		if (hasCode(error, "ENOENT")) {
			return undefined;
		}
		throw error;
	}
	const repo = text.trim();
	if (!REPOSITORY.test(repo)) {
		throw environmentError(
			"GITHUB_PIN",
			`${pinPath(state)} holds no owner/repo; root writes it with ${SETUP} --pin <project root> <owner/repo>`,
			"limen github doctor",
		);
	}
	return repo;
}

/**
 * The URL of the origin remote of the checkout at `root`, read with git as the account that runs it: the coordinator's
 * commands and the doctor, never the poller, which reads root's pin instead (A-063, D-170); undefined when git names
 * none.
 */
function originUrl(root: string): string | undefined {
	const result = spawnSync("git", ["remote", "get-url", "origin"], { cwd: root, encoding: "utf8" });
	return result.status === 0 ? result.stdout.trim() : undefined;
}

/** A github.com URL over HTTPS or SSH, with the `owner/repo` it names as its first group. */
const GITHUB_URL = /^(?:https:\/\/github\.com\/|git@github\.com:)([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+?)(?:\.git)?\/?$/;

/** The `owner/repo` that the github.com URL `url` names, over HTTPS or SSH; undefined for any other URL. */
function githubRepository(url: string): string | undefined {
	return GITHUB_URL.exec(url)?.[1];
}

/** The `owner/repo` of the GitHub origin of the checkout at `root`; GITHUB_ORIGIN when it has none or another host's. */
export function originRepository(root: string): string {
	const url = originUrl(root);
	if (url === undefined) {
		throw refused("GITHUB_ORIGIN", "github connect requires an origin remote");
	}
	const repository = githubRepository(url);
	if (repository === undefined) {
		throw refused("GITHUB_ORIGIN", "github connect requires a github.com origin (HTTPS or SSH)");
	}
	return repository;
}

/**
 * The `owner/repo` of the GitHub origin of the checkout at `root`, or undefined when it has no origin remote or one
 * not on github.com: an explicit absence, which the doctor reports as a repair line (R-228 Change 4).
 */
export function githubOrigin(root: string): string | undefined {
	const url = originUrl(root);
	return url === undefined ? undefined : githubRepository(url);
}

export async function readBinding(root: string): Promise<GithubBinding | undefined> {
	try {
		const value = JSON.parse(await readFile(bindingPath(root), "utf8")) as GithubBinding;
		if (!REPOSITORY.test(value.repo) || !value.user || !value.connectedAt) {
			throw refused("GITHUB_BINDING", "invalid GitHub binding");
		}
		return { repo: value.repo, user: value.user, connectedAt: value.connectedAt };
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") {
			return undefined;
		}
		throw error;
	}
}

// `pr` is the issue or pull request number; GitHub numbers both in one sequence. An issue claim has no base or head.
// `id` is the triggering comment ID, or `issue-<number>` when the issue body itself carries the request.
export type GithubClaim = {
	repo: string;
	id: number | string;
	pr: number;
	actor: string;
	url: string;
	title?: string;
	body?: string;
	discussion?: string;
	command?: string;
	answer?: string;
	outcomeNonce?: string; // poller-private; never in the readable copy the coordinator's account reads (D-164)
	receipt?: string;
	attemptedAt?: string;
	job?: string;
	branch?: string;
	startComment?: number;
	terminalComment?: number;
	noticeComment?: number;
} & (
	| { kind?: undefined; base: string; baseRef: string; head: string }
	| { kind: "issue"; base?: undefined; baseRef?: undefined; head?: undefined }
);

/**
 * The receipt prefix of a claim the poller refused itself, before any handoff (A-003); its reason follows. The poller
 * writes it, and `github review` and `github work` refuse such a claim, so the refusal holds for every reader of the
 * state (z. 14): its root is a constant that no process of the agents' account can move outside test mode.
 */
export const POLLER_REFUSAL = "refused: ";

export const githubMarker = (claim: GithubClaim) => `GitHub doorbell: ${claim.repo.toLowerCase()}#${claim.id}`;
export const githubSubject = (claim: GithubClaim) => `${claim.kind === "issue" ? "issue" : "PR"} #${claim.pr}`;
export const githubBranch = (claim: GithubClaim) =>
	`limen/github-${claim.kind === "issue" ? "issue" : "pr"}-${claim.pr}-${claim.id}`;

/** A job folder that carries a claim's marker, and whether it is in the job archive. */
export type MarkedJob = ArchivedJob & { readonly archived: boolean };

/**
 * The first job folder of the project, in `jobFolders` order and then in the job archive's, whose task starts with the
 * claim's marker: the one scan for the claim's job, in any state and of any shape, which `matchedGithubJob` and the
 * handoff gate both read. The archive holds the job retire moved, also one the poller never saw past `starting`, whose
 * gate would otherwise read as a crash's (R-099's open point 2). A folder of the archive whose record is absent or
 * `starting` never ran, so it never answered the claim: only the seat sweep's daily prune moves such a folder there,
 * the record or creation folder of a start that ended before its wrapper ran, as a crashed handoff leaves it, so it
 * holds no gate (R-101 review round 1, F1); the prune reads a creation folder by either prefix, `.creating-<id>` or an
 * older version's `.publishing-<id>` (R-136), so this scan reads both through the archive. A `starting` record in
 * `.limen/jobs/` is a live handoff, and it counts.
 */
export async function markedJob(root: string, claim: GithubClaim): Promise<MarkedJob | undefined> {
	const jobsRoot = join(root, ".limen/jobs");
	const folders: MarkedJob[] = [
		...(await jobFolders(jobsRoot)).map((id) => ({ id, jobDir: join(jobsRoot, id), archived: false })),
		...(await archivedJobs(root)).map((job) => ({ ...job, archived: true })),
	];
	for (const folder of folders) {
		if (!(await readJobFile(join(folder.jobDir, "task.md"), 4096)).startsWith(`${githubMarker(claim)}\n`)) {
			continue;
		}
		if (!folder.archived || everRan((await readRecord(folder.jobDir))?.state)) {
			return folder;
		}
	}
	return undefined;
}

/**
 * The job that answers the claim: the one record whose task starts with the claim's marker (`markedJob`), in
 * `.limen/jobs/` or the job archive, when its shape is a pinned review or a work job on the claim's branch; for a job in
 * the archive, `archived` is its folder from the project's root, where the poller reads its files. Any other shape with
 * the marker throws.
 */
export async function matchedGithubJob(
	root: string,
	claim: GithubClaim,
): Promise<{ id: string; branch: string; state: string; review: boolean; archived?: string } | undefined> {
	const found = await markedJob(root, claim);
	if (found === undefined) {
		return undefined;
	}
	const { id, jobDir } = found;
	// The record is read under the poller's rule: a regular file with one name, through its validators.
	const record = await readRecord(jobDir);
	if (!record || record.state === "starting") {
		return undefined; // the wrapper has not run the job yet
	}
	const { candidate, base, branch, role } = record;
	const isReview = claim.kind !== "issue" && candidate === claim.head && base === claim.base;
	const isWork = !candidate && SHA1_ID.test(base ?? "") && role === "worker" && branch === githubBranch(claim);
	if (!isReview && !isWork) {
		throw conflict(root, claim, found);
	}
	const archived = found.archived ? { archived: relative(root, jobDir) } : {};
	return { id, branch: branch ?? "", state: record.state, review: isReview, ...archived };
}

/**
 * The refusal of a claim whose marked job has another shape. `limen show` refuses a job in the job archive, so for one
 * there the message names its folder and `next` names no command (T-37; R-031, review round 1, F6).
 */
function conflict(root: string, claim: GithubClaim, { id, jobDir, archived }: MarkedJob): Refusal {
	if (archived) {
		const folder = relative(root, jobDir);
		return refused(
			"GITHUB_CONFLICT",
			`conflicting job ${id} for ${githubMarker(claim)} in the job archive, ${folder}; inspect that folder before retrying`,
		);
	}
	return refused(
		"GITHUB_CONFLICT",
		`conflicting job ${id} for ${githubMarker(claim)}; inspect it before retrying`,
		`limen show ${id}`,
	);
}
