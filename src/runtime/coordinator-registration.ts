// The registration of a project's coordinator (A-033, D-179 (1)): the file `.limen/coordinator.json` of the project
// root, which root's start tool (seat/coordinator.ts) writes before it starts Pi. It names the root, the start tool's
// own process, the parent of the coordinator's scope, so every process of the session descends from it, with that
// process's start time and boot as a lock record names its owner, when it started, the Herdr pane it started in, where
// the GitHub module prompts and a wake is delivered (never a permission, T-03), and each Pi session the wake hook
// started in it, since `/new` changes the session and not the process. It is written whole under the lock module, so
// two writes at once go one after the other. A registration whose process is gone by the lock module's rule
// (src/lock.ts), one of another boot or of a dead pid, is replaced by the next start; a live one refuses it, so a
// project has one coordinator. The file lies in the account-writable `.limen/`, under G2's accepted risk for Limen's
// own files. One read function gives the live registration to the code that asks which process is the project's
// coordinator, and one function says whether the caller is that coordinator, for every coordinator-only command (gate
// 2 §2, A-061, R-131): the project has a live registration, the caller runs in no job's scope, and it descends from the
// registered process. No environment variable decides it.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { atomicWrite } from "../atomic-write.ts";
import {
	arrayOf,
	at,
	type BadData,
	checkValue,
	isoTime,
	matching,
	object,
	optional,
	parseJson,
	string,
} from "../boundary.ts";
import { SESSION_ID } from "../job/job.ts";
import { ownerFields, ownerGoneNow, ownIdentity, type ProcessOwner, withLock } from "../lock.ts";
import { LimenError, type Refusal, refused } from "../outcome.ts";
import { ancestorPids } from "../platform/ancestry.ts";
import { ROOT_NODE } from "../platform/engine-install.ts";
import { missingPath } from "../system-error.ts";
import { ownJobScope } from "./launcher.ts";

/** The registration's file in the project's `.limen/`. */
const REGISTRATION = "coordinator.json";
const FIELDS = ["root", "pid", "born", "bootId", "startedAt", "pane", "sessions"];
/** What a session id of the registration is, as a BAD_DATA message says it expected one. */
const SESSION_EXPECTED = "a Pi session id";
/**
 * The start tool's command (seat/coordinator.ts), which every text that tells how to start a coordinator names with
 * the project root, since only it registers one: written once, beside the registration it writes (T-25 (2); R-131
 * review round 2, note 2). It runs the tool with root's Node by its absolute path, since the tool refuses another Node,
 * such as the agents' account's own `node` on its PATH (D-201).
 */
export const COORDINATOR_START = `${ROOT_NODE} /opt/limen/seat/coordinator.ts start`;

/** A project's registered coordinator: its root, its process, when it started, its pane in Herdr and its sessions. */
export type Registration = ProcessOwner & {
	readonly root: string;
	/** When the start tool registered it, as an ISO time. */
	readonly startedAt: string;
	/** The Herdr pane the start tool ran in, when it ran in one. */
	readonly pane?: string;
	/** The Pi session ids the wake hook started in the coordinator's process, oldest first (A-033). */
	readonly sessions?: readonly string[];
};

/** The registration's file of the project at `root`. */
export function registrationFile(root: string): string {
	return join(root, ".limen", REGISTRATION);
}

/** The validator of a registration (src/boundary.ts, T-27 (2)). */
function registrationOf(value: unknown, field: string): Registration {
	const fields = object(FIELDS)(value, field);
	const root = string(fields.get("root"), at(field, "root"));
	const owner = ownerFields(fields, field);
	const startedAt = isoTime(fields.get("startedAt"), at(field, "startedAt"));
	const pane = optional(string)(fields.get("pane"), at(field, "pane"));
	const sessions = optional(arrayOf(matching(SESSION_ID, SESSION_EXPECTED)))(
		fields.get("sessions"),
		at(field, "sessions"),
	);
	return {
		root,
		...owner,
		startedAt,
		...(pane === undefined ? {} : { pane }),
		...(sessions === undefined ? {} : { sessions }),
	};
}

/** The registration's text as the file holds it. */
function registrationText(registration: Registration): string {
	return `${JSON.stringify(registration, null, "\t")}\n`;
}

/** The registration in `file`; undefined when there is none, and the typed error of a file that is no registration. */
async function readRegistration(file: string): Promise<Registration | BadData | undefined> {
	let text: string;
	try {
		text = await readFile(file, "utf8");
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		throw error;
	}
	return parseJson(file, text, registrationOf);
}

/**
 * The live registration of the project at `root`: undefined when it has none or its process is gone; a file that is
 * no registration throws its typed error, BAD_DATA (T-01). It reads only, and waits for no lock (T-04).
 */
export async function liveRegistration(root: string): Promise<Registration | undefined> {
	const last = await lastRegistration(root);
	return last?.live ? last.registration : undefined;
}

/**
 * The registration of the project at `root`, live or gone, and whether its process is live; undefined when it has none.
 * The alerts read the start of the last coordinator, so a project whose wakes wait rings once until a coordinator
 * starts (A-033, R-132). A file that is no registration throws its typed error, BAD_DATA (T-01). It reads only, and
 * waits for no lock (T-04).
 */
export async function lastRegistration(
	root: string,
): Promise<{ readonly registration: Registration; readonly live: boolean } | undefined> {
	const found = await readRegistration(registrationFile(root));
	if (found instanceof LimenError) {
		throw found;
	}
	return found === undefined ? undefined : { registration: found, live: !(await ownerGoneNow(found)) };
}

/**
 * Registers this process as the coordinator of the project at the real path `root`, started in the Herdr pane `pane`
 * when given, and returns the registration: under the lock of the registration's file, a live registration refuses
 * with COORDINATOR_LIVE (exit code 1), naming its pid and when it started, and leaves the file as it is; a gone one is
 * replaced whole; a file that is no registration throws its typed error, BAD_DATA (exit code 4).
 */
export async function registerCoordinator(root: string, pane: string | undefined): Promise<Registration> {
	const file = registrationFile(root);
	return withLock({ file }, async () => {
		const found = await readRegistration(file);
		if (found instanceof LimenError) {
			throw found;
		}
		if (found !== undefined && !(await ownerGoneNow(found))) {
			const where = found.pane === undefined ? "" : ` in the Herdr pane ${found.pane}`;
			throw refused(
				"COORDINATOR_LIVE",
				`the coordinator of ${root} runs: pid ${found.pid}, started at ${found.startedAt}${where}; a project has one coordinator`,
			);
		}
		const registration: Registration = {
			root,
			...(await ownIdentity()),
			startedAt: new Date().toISOString(),
			...(pane === undefined ? {} : { pane }),
		};
		await atomicWrite(file, registrationText(registration));
		return registration;
	});
}

/**
 * Whether the caller is the registered coordinator of the project at `root` (gate 2 §2, A-061): the project has a live
 * registration, this process runs in no job's scope (`ownJobScope`, its own cgroup), and it is the registered process
 * or descends from it. It gives that registration, or the refusal NOT_COORDINATOR (exit code 1) that
 * names which of the three failed; a file that is no registration throws its typed error, BAD_DATA. It reads only, and
 * waits for no lock.
 * A job's processes descend from the coordinator while their spawn runs, so the scope is asked before the ancestry; a
 * process deliberately moved to another cgroup is G2's accepted risk.
 */
export async function registeredCoordinator(root: string): Promise<Registration | Refusal> {
	const registration = await liveRegistration(root);
	if (registration === undefined) {
		return refused(
			"NOT_COORDINATOR",
			`the project ${root} has no live registered coordinator, whose session alone may run this; start one with ${COORDINATOR_START} ${root}`,
		);
	}
	const scope = ownJobScope();
	if (scope !== undefined) {
		return refused(
			"NOT_COORDINATOR",
			`this process runs in the scope ${scope} of a job, and a job is never the coordinator of ${root}; ask the coordinator in its own session`,
		);
	}
	if (process.pid !== registration.pid && !(await descendsFrom(registration.pid))) {
		return refused(
			"NOT_COORDINATOR",
			`this process does not descend from the registered coordinator of ${root}, pid ${registration.pid}; run it in that coordinator's session`,
		);
	}
	return registration;
}

/** Whether `pid` is an ancestor of this process, by the bounded walk the group's coordinator is recognized by too. */
async function descendsFrom(pid: number): Promise<boolean> {
	for await (const ancestor of ancestorPids()) {
		if (ancestor === pid) {
			return true;
		}
	}
	return false;
}

/**
 * Adds the Pi session `session` to the registration of the project at `root` when this process is its registered
 * coordinator (`registeredCoordinator`), under the registration's lock (A-033): the wake hook calls it at every
 * session start, `/new` included. A registration replaced since, by a later start, and one that lists the session
 * already, stay as they are; a caller that is not the coordinator writes nothing. Returns whether it added the session.
 * A session id that is no Pi session id, which would make every reader refuse the registration, throws BAD_DATA, naming
 * the file and the field, before the lock (R-131 review round 1, finding 8).
 */
export async function addCoordinatorSession(root: string, session: string): Promise<boolean> {
	const file = registrationFile(root);
	const checked = checkValue(file, session, matching(SESSION_ID, SESSION_EXPECTED), { field: "sessions" });
	if (checked instanceof LimenError) {
		throw checked;
	}
	const coordinator = await registeredCoordinator(root);
	if (coordinator instanceof LimenError) {
		return false;
	}
	return withLock({ file }, async () => {
		const found = await readRegistration(file);
		if (found instanceof LimenError) {
			throw found;
		}
		const same = found?.pid === coordinator.pid && found.startedAt === coordinator.startedAt;
		if (found === undefined || !same || found.sessions?.includes(session)) {
			return false;
		}
		await atomicWrite(file, registrationText({ ...found, sessions: [...(found.sessions ?? []), session] }));
		return true;
	});
}
