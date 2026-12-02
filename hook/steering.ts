import {
	appendFileSync,
	existsSync,
	type FSWatcher,
	lstatSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
	watch,
} from "node:fs";
import { join } from "node:path";
import { atomicRenameSync, atomicWriteSync } from "../src/atomic-write.ts";
import { transport } from "../src/config.ts";
import { readRecordSync } from "../src/job/record.ts";
import { type SteerEnvelope, type SteerOrigin, steerEnvelope } from "../src/job/steer-inbox.ts";
import { LimenError } from "../src/outcome.ts";
import { ownHooks } from "../src/runtime/hook-set.ts";
import { type PiApi, recorded } from "../src/runtime/pi-api.ts";
import { codeOf, missingPath } from "../src/system-error.ts";

const CLAIM_STALE_MS = 30_000;
/**
 * What a delivered steer starts with, by its origin: A-028's own words, so the model reads a coordinator's correction
 * and Limen's notice apart (R-053 Decision 1).
 */
const ORIGIN_PREFIX: Readonly<Record<SteerOrigin, string>> = {
	coordinator: "Coordinator correction:",
	"limen-deadline": "Limen notice:",
};

/** An inbox entry as the hook reads it: its envelope, or why it is not delivered. */
type Entry = { readonly envelope: SteerEnvelope } | { readonly rejected: string };

/**
 * Steering delivers a job's steers between its tool calls, each with its origin first; an inbox entry without a valid
 * envelope (src/job/steer-inbox.ts), and in a review job any entry but Limen's notice, is not delivered: it moves to
 * `steer/rejected/` with a line in the job's log, and the entries after it still go (A-028). Only a job's session holds
 * it (src/runtime/hook-set.ts, A-082), whatever the switches say, so in a coordinator's the factory returns before it
 * reads any switch or registers a handler (R-044 Decision 19 F3).
 */
export default function limenSteering(pi: Pick<PiApi, "on" | "sendUserMessage">): void {
	if (transport("LIMEN_JOB") !== "1" || !ownHooks(process.cwd()).includes("steering")) {
		return;
	}
	let watcher: FSWatcher | undefined;
	let sweepTimer: NodeJS.Timeout | undefined;
	let changeTimer: NodeJS.Timeout | undefined;
	let jobDir: string | undefined;
	let role: string | null = null;
	const stop = () => {
		watcher?.close();
		watcher = undefined;
		if (sweepTimer) {
			clearInterval(sweepTimer);
		}
		sweepTimer = undefined;
		if (changeTimer) {
			clearTimeout(changeTimer);
		}
		changeTimer = undefined;
		jobDir = undefined;
	};
	const sweep = () => {
		if (!jobDir) {
			return;
		}
		try {
			for (const name of pendingNames(jobDir)) {
				if (!deliver(pi, jobDir, name, role)) {
					break;
				}
			}
		} catch {
			// Delivery is advisory; inbox files remain until a later sweep.
		}
	};
	const scheduleSweep = () => {
		if (!jobDir || changeTimer) {
			return;
		}
		changeTimer = setTimeout(() => {
			changeTimer = undefined;
			sweep();
		}, 50);
		changeTimer.unref();
	};
	pi.on(
		"session_start",
		recorded(() => {
			stop();
			const root = transport("LIMEN_CONTEXT_ROOT");
			const id = transport("LIMEN_JOB_ID");
			if (!root || !id) {
				return;
			}
			const job = join(root, ".limen", "jobs", id);
			if (!existsSync(job)) {
				return;
			}
			// The role is written once when the job is created, so one read serves the session; a record that does not
			// read throws its BAD_DATA to Pi, and the hook takes no entry of the inbox in this session (T-01).
			role = readRecordSync(job)?.role ?? null;
			try {
				mkdirSync(join(job, "steer", "inbox"), { recursive: true });
				mkdirSync(join(job, "steer", "delivered"), { recursive: true });
				atomicWriteSync(join(job, "steer", "ready"), "1\n", { exclusive: true });
			} catch {
				if (!existsSync(join(job, "steer", "ready"))) {
					return;
				}
			}
			jobDir = job;
			try {
				watcher = watch(join(job, "steer"), { recursive: true }, scheduleSweep);
				watcher.unref();
				watcher.on("error", () => {
					watcher?.close();
					watcher = undefined;
				});
			} catch {
				// Polling still delivers.
			}
			sweepTimer = setInterval(sweep, 500);
			sweepTimer.unref();
			sweep();
		}),
	);
	pi.on("session_shutdown", recorded(stop));
}

/**
 * Delivers the inbox entry `name` of `job`, whose record names `role`, or moves it to `steer/rejected/` when it is not
 * to be delivered; whether the sweep goes on to the next entry. A rejected entry does not stop it (R-053 Decision 5),
 * a failed claim or send does, and the entry stays for a later sweep.
 */
function deliver(pi: Pick<PiApi, "sendUserMessage">, job: string, name: string, role: string | null): boolean {
	const inbox = join(job, "steer", "inbox", name);
	const claim = join(job, "steer", "claims", name);
	const delivered = join(job, "steer", "delivered", name);
	mkdirSync(join(job, "steer", "claims"), { recursive: true });
	mkdirSync(join(job, "steer", "delivered"), { recursive: true });
	recoverClaim(claim, delivered);
	if (existsSync(delivered)) {
		rmSync(inbox, { force: true });
		return true;
	}
	const entry = inboxEntry(job, name, role);
	if (entry === undefined) {
		return true;
	}
	if ("rejected" in entry) {
		reject(job, name, entry.rejected);
		return true;
	}
	const { from, text } = entry.envelope;
	const sent = `${ORIGIN_PREFIX[from]} ${text}`;
	try {
		mkdirSync(claim);
		atomicWriteSync(join(claim, "owner"), `${process.pid}\n${new Date().toISOString()}\n`);
		atomicWriteSync(join(claim, "text"), `${sent}\n`);
	} catch {
		return false;
	}
	try {
		pi.sendUserMessage(sent, { deliverAs: "steer" });
		atomicWriteSync(join(claim, "accepted"), "1\n");
		atomicRenameSync(claim, delivered);
		rmSync(inbox, { force: true });
		logLine(job, `steered: ${preview(text)}`);
		return true;
	} catch {
		rmSync(claim, { recursive: true, force: true });
		return false;
	}
}

/**
 * The inbox entry `name` of `job` as the hook delivers it: its envelope, or why it is not delivered: no regular file
 * (a folder or a link, which the hook never follows), a file that cannot be read, no valid envelope, or, in a review
 * job, any origin but Limen's notice, since a different focus is a new review (A-028). Undefined once the entry is
 * gone.
 */
function inboxEntry(job: string, name: string, role: string | null): Entry | undefined {
	const path = join(job, "steer", "inbox", name);
	const shown = `steer/inbox/${name}`;
	const found = lstatSync(path, { throwIfNoEntry: false });
	if (found === undefined) {
		return undefined;
	}
	if (!found.isFile()) {
		const kind = found.isDirectory() ? "a folder" : found.isSymbolicLink() ? "a link" : "another kind of file";
		return { rejected: `${shown}: expected a regular file, got ${kind}` };
	}
	let text: string;
	try {
		text = readFileSync(path, "utf8");
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		// A read that throws would end the sweep and hold every later entry (R-053 Decision 7): the entry is refused,
		// with the read's error in its log line.
		return { rejected: `${shown}: expected a readable file, got ${codeOf(error) ?? String(error)}` };
	}
	const envelope = steerEnvelope(shown, text.trim());
	if (envelope instanceof LimenError) {
		return { rejected: envelope.message };
	}
	if (role === "reviewer" && envelope.from !== "limen-deadline") {
		return {
			rejected: `${shown}: a review job takes only a Limen notice, from "limen-deadline", got from ${JSON.stringify(envelope.from)}`,
		};
	}
	return { envelope };
}

/**
 * Moves the inbox entry `name` of `job` unchanged into `steer/rejected/`, under its own name, or with a suffix when an
 * entry of that name is there already, so the log's line points at a file that still shows what was refused (R-053
 * Decision 2), and writes that line with `why`.
 */
function reject(job: string, name: string, why: string): void {
	const folder = join(job, "steer", "rejected");
	mkdirSync(folder, { recursive: true });
	let kept = name;
	for (let copy = 2; existsSync(join(folder, kept)); copy += 1) {
		kept = `${name}-${copy}`;
	}
	atomicRenameSync(join(job, "steer", "inbox", name), join(folder, kept));
	logLine(job, `steer rejected: ${why}; moved to steer/rejected/${kept}`);
}

/** Appends `text` to the job's log as one line of Limen's. */
function logLine(job: string, text: string): void {
	appendFileSync(join(job, "log"), `[limen ${new Date().toISOString()}] ${text}\n`);
}

function pendingNames(job: string): string[] {
	try {
		return readdirSync(join(job, "steer", "inbox"))
			.filter((name) => /^\d+$/.test(name))
			.sort((left, right) => Number(left) - Number(right));
	} catch {
		return [];
	}
}

function recoverClaim(claim: string, delivered: string): void {
	try {
		if (!existsSync(claim)) {
			return;
		}
		const age = Date.now() - statSync(claim).mtimeMs;
		if (age < CLAIM_STALE_MS) {
			return;
		}
		if (existsSync(join(claim, "accepted"))) {
			if (!existsSync(delivered)) {
				atomicRenameSync(claim, delivered);
			} else {
				rmSync(claim, { recursive: true, force: true });
			}
			return;
		}
		rmSync(claim, { recursive: true, force: true });
	} catch {
		// Another sweep recovered it first.
	}
}

function preview(text: string): string {
	const line = text.split("\n")[0] ?? "";
	return line.length <= 120 ? line : `${line.slice(0, 119)}…`;
}
