// The registration of a project's coordinator (A-033, D-179 (1)): the file `.limen/coordinator.json` of the project
// root, which root's start tool (seat/coordinator.ts) writes before it starts Pi. It names the root, the start tool's
// own process, the parent of the coordinator's scope, so every process of the session descends from it, with that
// process's start time and boot as a lock record names its owner, when it started, and the Herdr pane it started in,
// where a wake is delivered (never a permission, T-03). It is written whole under the lock module, so two starts at
// once write one after the other. A registration whose process is gone by the lock module's rule (src/lock.ts), one of
// another boot or of a dead pid, is replaced by the next start; a live one refuses it, so a project has one
// coordinator. The file lies in the account-writable `.limen/`, under G2's accepted risk for Limen's own files. One
// read function gives the live registration to the code that asks which process is the project's coordinator (R-131,
// R-132).
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { atomicWrite } from "../atomic-write.ts";
import { at, type BadData, isoTime, object, optional, parseJson, string } from "../boundary.ts";
import { ownerFields, ownerGoneNow, ownIdentity, type ProcessOwner, withLock } from "../lock.ts";
import { LimenError, refused } from "../outcome.ts";
import { missingPath } from "../system-error.ts";

/** The registration's file in the project's `.limen/`. */
const REGISTRATION = "coordinator.json";
const FIELDS = ["root", "pid", "born", "bootId", "startedAt", "pane"];

/** A project's registered coordinator: its root, its process, when it started and, in Herdr, its pane. */
export type Registration = ProcessOwner & {
	readonly root: string;
	/** When the start tool registered it, as an ISO time. */
	readonly startedAt: string;
	/** The Herdr pane the start tool ran in, when it ran in one. */
	readonly pane?: string;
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
	return { root, ...owner, startedAt, ...(pane === undefined ? {} : { pane }) };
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
	const found = await readRegistration(registrationFile(root));
	if (found instanceof LimenError) {
		throw found;
	}
	return found !== undefined && !(await ownerGoneNow(found)) ? found : undefined;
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
		await atomicWrite(file, `${JSON.stringify(registration, null, "\t")}\n`);
		return registration;
	});
}
