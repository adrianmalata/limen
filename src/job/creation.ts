import { mkdir, readFile, rm, stat } from "node:fs/promises";
import { userInfo } from "node:os";
import { basename, dirname } from "node:path";
import { atomicRename, atomicWrite } from "../atomic-write.ts";
import { transport } from "../config.ts";
import { LimenError } from "../outcome.ts";
import { platform } from "../platform/platform.ts";
import { FIXED_FILE } from "../runtime/compaction.ts";
import { CONTEXT_FILE } from "../runtime/context-message.ts";
import { registeredCoordinator } from "../runtime/coordinator-registration.ts";
import type { EngineId } from "../runtime/engine.ts";
import type { RecordedCriteria } from "./criteria.ts";
import { groupLock } from "./group-registry.ts";
import { SESSION_ID } from "./job.ts";
import { START_STATE_FILE } from "./read-only.ts";
import { createRecord, type Facts, writeProgress } from "./record.ts";

/**
 * Prune and land remove a worktree only while they hold this lock, deciding from job records they read inside it.
 * A job's creation holds it too, so no job claims a worktree between that read and the removal, and prune moves a
 * creation folder a crash left only under it.
 */
export function worktreeLock<T>(jobsRoot: string, operation: () => Promise<T>): Promise<T> {
	return groupLock(worktreeGuard(jobsRoot).folder, operation, "wait");
}
/** The lock of `worktreeLock`, for an operation of src/operation.ts whose apply removes a worktree under it. */
export function worktreeGuard(jobsRoot: string): { readonly folder: string } {
	return { folder: `${dirname(jobsRoot)}/prune` };
}

/**
 * One line naming who ran this spawn or continue in the project at `root`, the folder that holds its `.limen/`: a Limen
 * job, from what the environment shows, else `coordinator` when this process is the project's registered coordinator
 * (`registeredCoordinator`, R-131), then the Pi session and the Herdr pane the environment names, as hints for a
 * person, the user and the parent process. Unknown parts are left out. A registration that does not read throws
 * BAD_DATA, so spawn and continue read it in their validate.
 */
export async function spawnerLine(root: string): Promise<string> {
	const job = transport("LIMEN_JOB_ID")?.trim();
	if (job && SESSION_ID.test(job)) {
		return `job ${job}`;
	}
	const parts: string[] = (await registeredCoordinator(root)) instanceof LimenError ? [] : ["coordinator"];
	const session = process.env.PI_SESSION_ID?.trim();
	if (session && SESSION_ID.test(session)) {
		parts.push(`pi session ${session}`);
	}
	const pane = process.env.HERDR_PANE_ID?.trim();
	if (process.env.HERDR_ENV === "1" && pane && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(pane)) {
		parts.push(`herdr pane ${pane}`);
	}
	const user = process.env.USER?.trim() || userInfo().username;
	if (user) {
		parts.push(`user ${user}`);
	}
	const command = platform.commandName(process.ppid);
	if (command) {
		parts.push(`parent ${command} (pid ${process.ppid})`);
	}
	return parts.join(", ");
}

type NewJob = {
	readonly task: string | Uint8Array;
	/**
	 * Who ran the spawn or continue, as `spawnerLine` says it, which their validate reads, so a registration that does
	 * not read refuses before any write (T-38, R-131 review round 1, finding 4).
	 */
	readonly spawner: string;
	/**
	 * The Limen context message the job's session opens with (src/runtime/context-message.ts), saved as `context.md` in
	 * the same rename as the record, so a spawn that never creates its job leaves none (T-38) and a continuation can
	 * carry it byte for byte (A-079). A job no engine runs, a group's land job, has none, so no wrapper would start an
	 * engine for it (R-205).
	 */
	readonly context?: string | Uint8Array;
	/**
	 * The fixed text of the job's task, which the fixed-text hook sends again after a compaction (R-220), saved as
	 * `fixed.md` in the same rename as the record; none for a job that is no group's member.
	 */
	readonly fixed?: string | Uint8Array;
	readonly label: string;
	readonly branch: string;
	/** The job's worktree; none for a job no engine runs, whose branch alone holds its work (R-205). */
	readonly worktree?: string;
	readonly base: string;
	readonly role: string;
	/** The engine of the job's route; none for a job no engine runs, whose record names no route (R-205). */
	readonly engine?: EngineId;
	/** The start-queue order: 1 is the most urgent. */
	readonly priority?: number;
	/** The model of the job's route, compared with the served model in `limen show <id>`. */
	readonly model?: string;
	/** The provider and the reasoning level of the route (D-043). */
	readonly provider?: string;
	readonly thinking?: string;
	/** The job's time limit in milliseconds, which the record keeps with its route (A-030, R-152). */
	readonly timeout?: number;
	readonly extensions?: readonly string[];
	readonly repo?: string;
	readonly group?: { readonly id: string; readonly team: string };
	/** The continued job: `limen continue` records it as `parent`. */
	readonly parent?: string;
	readonly candidate?: string;
	readonly session?: { readonly source: string; readonly name: string };
	/** The number of a resume after the subscription limit (A-016 (5)), which the record keeps as `quotaAttempt`. */
	readonly quotaAttempt?: number;
	/** A read-only parent's start state, which a continuation carries (src/job/read-only.ts, R-045 Decision 14). */
	readonly startState?: Uint8Array;
	/**
	 * The ticket the task names with its criteria and the published copy's commit, which the record keeps (R-063); a
	 * review's, those of the job it reviews with Limen's fixed judgments (R-064), and the `met` answers it carries over
	 * from its ticket's previous review (src/job/carry-over.ts, R-177).
	 */
	readonly criteria?: RecordedCriteria;
	/** The review round of the job's ticket, the count at its start plus one (src/job/rounds.ts, R-069). */
	readonly round?: number;
	/** The group whose final result a group's land job lands, which its record keeps in `landsGroup` (R-205). */
	readonly landsGroup?: string;
};

/**
 * The prefix of a job's creation folder, the hidden folder of `.limen/`, `.creating-<id>`, that the job is created in;
 * a crash before the rename leaves it, and the seat sweep's daily prune moves it into the job archive once its spawner
 * is gone (R-101).
 */
const CREATING = ".creating-";
/**
 * The prefixes of a creation folder that the daily prune reads: `CREATING`, and `.publishing-`, kept for a folder that
 * an older version left before "publish" became the word of the owner channel's publication of `main` alone (T-18,
 * R-136). Nothing writes the older prefix now.
 */
export const CREATION_PREFIXES: readonly string[] = [CREATING, ".publishing-"];

/**
 * Creates a job before its protected worktree is made or restored: its complete starting record (state `starting`,
 * src/job/record.ts), the progress file and the content files, the context message and the fixed text among them, all
 * in a creation folder that one rename makes the job's.
 */
export async function createJob(jobDir: string, job: NewJob): Promise<void> {
	const jobsRoot = dirname(jobDir);
	const creating = `${dirname(jobsRoot)}/${CREATING}${basename(jobDir)}`;
	await mkdir(jobsRoot, { recursive: true });
	await mkdir(creating);
	try {
		const startedAt = new Date().toISOString();
		const files: Record<string, string | Uint8Array> = { "task.md": job.task, log: "" };
		if (job.context !== undefined) {
			files[CONTEXT_FILE] = job.context;
		}
		if (job.fixed !== undefined) {
			files[FIXED_FILE] = job.fixed;
		}
		if (job.startState) {
			files[START_STATE_FILE] = job.startState;
		}
		await mkdir(`${creating}/notify`, { recursive: true });
		const attempt = job.quotaAttempt === undefined ? {} : { quotaAttempt: job.quotaAttempt };
		const round = job.round === undefined ? {} : { round: job.round };
		const lands = job.landsGroup === undefined ? {} : { landsGroup: job.landsGroup };
		const facts = { ...startingFacts(job, startedAt), ...attempt, ...(job.criteria ?? {}), ...round, ...lands };
		await createRecord(creating, basename(jobDir), facts);
		await writeProgress(creating, { activity: "think", lastTool: "", toolCalls: 0 });
		// Sequential writes settle before cleanup on failure; no write can outlive the hidden directory.
		for (const [name, body] of Object.entries(files)) {
			await atomicWrite(`${creating}/${name}`, body, { exclusive: true });
		}
		if (job.session) {
			await mkdir(`${creating}/session`);
			// A copy keeps the transcript's permission bits; the umask may narrow them, so it is never wider.
			const { mode } = await stat(job.session.source);
			await atomicWrite(`${creating}/session/${job.session.name}`, await readFile(job.session.source), {
				exclusive: true,
				mode: mode & 0o777,
			});
		}
		await atomicWrite(`${creating}/notify/ready`, "1\n", { exclusive: true });
		await worktreeLock(jobsRoot, () => atomicRename(creating, jobDir));
	} catch (error) {
		await rm(creating, { recursive: true, force: true });
		throw error;
	}
}

/** The facts the first record holds (D-057 (7.4)); what the job does not have is null. */
function startingFacts(job: NewJob, startedAt: string): Facts {
	// A job exports its id to the agent, so a spawn or continue run by a job's agent names it.
	// The picture nests a coordinator's workers under it by this link.
	const spawnedBy = transport("LIMEN_JOB_ID")?.trim();
	return {
		label: job.label,
		branch: job.branch,
		worktree: job.worktree ?? null,
		base: job.base,
		role: job.role,
		repo: job.repo ?? null,
		// A job's wake is the project's coordinator's, whichever session, tab or pane spawned it (A-033), so a new record
		// names none; an older record keeps its origin, which nothing reads.
		origin: { tab: null, pane: null, session: null },
		group: job.group?.id ?? null,
		team: job.group?.team ?? null,
		parent: job.parent ?? null,
		spawner: job.spawner || null,
		spawnedBy: spawnedBy && SESSION_ID.test(spawnedBy) ? spawnedBy : null,
		candidate: job.candidate ?? null,
		priority: job.priority ?? null,
		// The route the job runs on, as its start found it, with its time limit (A-030).
		route: {
			engine: job.engine ?? null,
			model: job.model ?? null,
			provider: job.provider ?? null,
			thinking: job.thinking ?? null,
			timeout: job.timeout ?? null,
		},
		extensions: [...(job.extensions ?? [])],
		// The spawning process. Until the wrapper runs the job, a live spawner means it is starting, not orphaned.
		spawnerPid: process.pid,
		startedAt,
	};
}
