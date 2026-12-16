// The recovery claim of a job folder (src/runtime/reap.ts): one process at a time ends what is left of a dead job.
// The claim is the folder `recovery` with one entry, `<pid>.<time>.<uuid>`, which holds its process's start time. A
// claimant writes its entry into a folder of its own, and the claim is created by one rename of that folder into place
// (R-136's word), so no reader sees a claim without its entry. A rename onto a claim another process filled fails with
// EEXIST or ENOTEMPTY, the one condition of a folder another process filled (R-236 Decision 3). A claim whose process
// is gone is stale; a claimant removes only each entry it saw there, so it never removes the entry of a process that
// created the claim since.
import { randomUUID } from "node:crypto";
import { mkdir, readdir, rm, rmdir } from "node:fs/promises";
import { atomicRename, atomicWrite } from "../atomic-write.ts";
import { textFile } from "../job/record.ts";
import { platform } from "../platform/platform.ts";
import { hasCode, missingPath } from "../system-error.ts";

/** How long an entry whose name holds no valid pid holds the claim after the time its name holds. */
const YOUNG_MS = 5_000;
/** How many times a claimant tries to create the claim, removing a stale one between two tries. */
const ATTEMPTS = 2;

/**
 * Takes the recovery claim of the job folder `jobDir`: the function that releases it, or undefined when a live process
 * holds it. A stale claim is removed and created again once; a claim another process created meanwhile is that
 * process's.
 */
export async function claimRecovery(jobDir: string): Promise<(() => Promise<void>) | undefined> {
	const claim = `${jobDir}/recovery`;
	const entry = `${process.pid}.${Date.now()}.${randomUUID()}`;
	const prepared = await prepareClaim(claim, entry);
	try {
		for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
			if (await createClaim(prepared, claim)) {
				return () => releaseClaim(claim, entry);
			}
			if (await claimHeld(claim)) {
				return undefined;
			}
		}
		return undefined;
	} finally {
		await rm(prepared, { recursive: true, force: true });
	}
}

/** Writes the entry `entry`, with this process's start time, into a folder of its own beside `claim`; its path. */
async function prepareClaim(claim: string, entry: string): Promise<string> {
	const prepared = `${claim}.${entry}`;
	await mkdir(prepared);
	const identity = await platform.processInfo(process.pid);
	await atomicWrite(`${prepared}/${entry}`, identity.kind === "present" ? identity.process.born : "");
	return prepared;
}

/** Creates the claim `claim` by one rename of the folder `prepared` into place; false when another process holds it. */
async function createClaim(prepared: string, claim: string): Promise<boolean> {
	try {
		await atomicRename(prepared, claim);
		return true;
	} catch (error) {
		if (hasCode(error, "EEXIST") || hasCode(error, "ENOTEMPTY")) {
			return false;
		}
		throw error;
	}
}

/**
 * Whether a live process holds the claim `claim`. When none does, each entry seen there is removed, and the claim's
 * folder once it is empty, so the next try creates the claim.
 */
async function claimHeld(claim: string): Promise<boolean> {
	for (const name of await claimEntries(claim)) {
		if (await entryHolds(claim, name)) {
			return true;
		}
		await rm(`${claim}/${name}`, { force: true });
	}
	await removeClaimFolder(claim);
	return false;
}

/** The names of the entries of the claim `claim`; none once it is gone; any other failure of the listing goes on. */
async function claimEntries(claim: string): Promise<string[]> {
	return readdir(claim).catch((error: unknown) => {
		if (missingPath(error)) {
			return [];
		}
		throw error;
	});
}

/**
 * Whether the entry `name` of the claim `claim` holds it: its process lives and is the one that wrote it, by the
 * start time it wrote, when it wrote one and that process's can be read; or its name holds no valid pid and its time
 * is less than `YOUNG_MS` ago.
 */
async function entryHolds(claim: string, name: string): Promise<boolean> {
	const [rawPid, rawTime] = name.split(".");
	const pid = Number(rawPid);
	const time = Number(rawTime);
	if (!(Number.isSafeInteger(pid) && pid > 0)) {
		return Number.isFinite(time) && Date.now() - time < YOUNG_MS;
	}
	if (!platform.processAlive(pid)) {
		return false;
	}
	const born = await textFile(`${claim}/${name}`);
	const info = born ? await platform.processInfo(pid) : undefined;
	return !info || info.kind === "unavailable" || (info.kind === "present" && info.process.born === born);
}

/** Releases the claim `claim` this process created with its entry `entry`: the entry, then the claim's folder. */
async function releaseClaim(claim: string, entry: string): Promise<void> {
	await rm(`${claim}/${entry}`, { force: true });
	await removeClaimFolder(claim);
}

/**
 * Removes the folder of the claim `claim`, which holds no entry it saw. A folder another process filled again since
 * (R-236 Decision 3) and one that is gone stay as they are; any other failure goes on (R-236).
 */
async function removeClaimFolder(claim: string): Promise<void> {
	try {
		await rmdir(claim);
	} catch (error) {
		if (hasCode(error, "EEXIST") || hasCode(error, "ENOTEMPTY") || missingPath(error)) {
			return;
		}
		throw error;
	}
}
