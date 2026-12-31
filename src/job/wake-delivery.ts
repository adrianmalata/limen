import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { appendInPlaceSync, atomicRenameSync, atomicWriteSync, TEMPORARY_NAME } from "../atomic-write.ts";
import { refusedValue } from "../boundary.ts";
import { limitMilliseconds } from "../limit-registry.ts";
import { limitMs } from "../project/limits.ts";
import { bestEffort, bestEffortSync, type SyncSideFailureSink } from "../side.ts";
import { hasCode, missingPath } from "../system-error.ts";
import { isTerminal } from "./job.ts";
import { ADVISORY_SOURCES, type AdvisorySource, type JobRecord, newestRun, readRecordSync } from "./record.ts";

// The notify/ record of who heard a job: claims, delivered slots, unconfirmed attempts, and the ready marker. Every job
// of a project belongs to its registered coordinator, whichever session or shell spawned it (A-033), so a slot names
// the session that heard the wake, and the family of the slot says whether the wake is heard at all. A claim, a mark or
// a receipt another process took first (`EEXIST`) or removed first (`missingPath`) is an expected condition; any other
// failure goes to the caller, and a side channel's, such as a log line's, to the caller's sink (T-01, R-234).
export const CLAIM_STALE_MS = 30_000;
const WAKE_ATTEMPTS = 2;
/** How long a finished job's wake waits for a coordinator before the alerts ring `no-coordinator` (A-033). */
const WAKE_GRACE_MS = limitMilliseconds("wake-grace-minutes");

/** The grace of the project at `root`: `wakeGrace` of its limits file, else the registry's (A-033, T-10). */
export function wakeGraceMs(root: string): number {
	return limitMs("wakeGrace", WAKE_GRACE_MS, root);
}

/**
 * Appends `line`, after the time, to the `log` of `folder`, a folder whose wakes these claims serve, a job's or a
 * project's (R-134 Change 4). A job can write the folder, so the log is taken only as a regular file with one name,
 * never through a link (R-052 Decision 8, R-134 Decision 15): a link, a file of another kind or with a second name is
 * BAD_DATA naming it, and nothing is written.
 */
export function appendWakeLog(folder: string, line: string): void {
	const path = join(folder, "log");
	const expected = "a regular file with one name";
	try {
		appendInPlaceSync(path, `[limen ${new Date().toISOString()}] ${line}\n`, (info) => {
			if (!info.isFile() || info.nlink > 1) {
				const got = info.isFile() ? `${info.nlink} names` : "another kind of file";
				throw refusedValue(path, { field: "", expected, got });
			}
		});
	} catch (error) {
		if (hasCode(error, "ELOOP")) {
			throw refusedValue(path, { field: "", expected, got: "a symbolic link" });
		}
		throw error;
	}
}

/**
 * Whether the completion wake of the finished job `job`, whose record is `record`, is owed, which the coordinator's
 * next start delivers (A-033, R-132 Decision 6): routable, of no group and no migration, neither landed nor abandoned,
 * not held for the subscription limit (`owedWake`, A-016 (2)), nor while its newest criteria run is pending (R-162
 * Decision 4) or a review's filing is (R-070 Decision 3), with no completion delivered in any session, and not stopped
 * after its attempts. A group member reports
 * through its group, never by wake, and a record the migration wrote is history only (D-057 (4)): the Limen that ran it
 * owed its wakes. Land and abandon are the coordinator's own acts on the job, so their markers say it heard enough
 * (R-132 Decision 10, F3). A receipt folder that does not read throws BAD_DATA (`slotsIn`).
 */
export function completionOwed(job: string, record: JobRecord | undefined = readRecordSync(job)): boolean {
	if (!(record && isTerminal(record.state)) || record.group || record.migrated || record.owedWake || !routable(job)) {
		return false;
	}
	// One wake, once the run ended, not two: R-159's runner, or the seat sweep after a lost one, ends every pending run;
	// a review's filing ends so too (R-070), and the wake then names its file.
	if (record.landed !== undefined || record.abandoned !== undefined || newestRun(record)?.outcome === "pending") {
		return false;
	}
	if (record.filing?.outcome === "pending") {
		return false;
	}
	return completionSlots(deliveredSlots(job)).length === 0 && !completionStopped(job);
}
/**
 * What a job still asks of the project's coordinator: `running` while it has not ended, `owed` while its completion
 * wake is owed (`completionOwed`), `nothing` once it is heard, stopped or held. A wake owed after the subscription
 * limit waits for the seat sweep to release it (A-016 (2)), one whose criteria run is pending for the run's end (R-162
 * Decision 4), and one whose review's filing is pending for the filing's end (R-070); the record's change then reopens
 * it.
 */
export function deliveryLeft(job: string): "nothing" | "running" | "owed" {
	const record = readRecordSync(job);
	if (!(record && isTerminal(record.state))) {
		return "running";
	}
	return completionOwed(job, record) ? "owed" : "nothing";
}
// Used-up attempts, or a claim kept blocked for a human, stop automatic completion delivery in every session.
export function completionStopped(job: string, claims = completionSlots(claimSlots(job))): boolean {
	return (
		claims.some((slot) => existsSync(join(job, "notify", "claims", slot, "blocked"))) ||
		attemptCount(join(job, "notify", "unconfirmed", "_completion")) >= WAKE_ATTEMPTS
	);
}
export type DeliveryCallbacks = {
	/** Where a side channel's failure of this delivery goes, such as its log line's or a rejected injection's (T-01). */
	readonly failures: SyncSideFailureSink;
	readonly blocked: () => void;
	readonly protected: (claim: string) => boolean;
	readonly pending: (claim: string, delivered: string) => void;
	readonly accepted: (claim: string) => void;
	readonly released: (claim: string) => void;
};
export function claimDelivery(
	job: string,
	slot: string,
	eligible: () => boolean,
	send: () => false | void | Promise<void>,
	callbacks: DeliveryCallbacks,
): boolean {
	const claim = join(job, "notify", "claims", slot);
	const delivered = join(job, "notify", "delivered", slot);
	if (unsuccessfulAttempts(claim) >= WAKE_ATTEMPTS) {
		return false;
	}
	mkdirSync(join(job, "notify", "claims"), { recursive: true });
	mkdirSync(join(job, "notify", "delivered"), { recursive: true });
	if (!callbacks.protected(claim)) {
		const recovered = recoverClaim(claim, callbacks.failures);
		if (recovered) {
			callbacks.released(claim);
		}
		if (recovered === "blocked") {
			callbacks.blocked();
		}
	}
	if (existsSync(delivered) || existsSync(claim) || !newClaim(claim)) {
		return false;
	}
	if (existsSync(delivered)) {
		// The released claim is the durable fact; a log line that cannot be written is the delivery's side failure.
		bestEffortSync(callbacks.failures, "wake log", () => appendWakeLog(job, `dropped duplicate wake for ${slot}`));
		rmSync(claim, { recursive: true, force: true });
		return false;
	}
	const sameKind = claimSlots(job).filter((name) => receiptFamily(name) === receiptFamily(slot));
	// Claims in flight count as attempts: same-family claims plus failures never exceed the ceiling.
	if (!eligible() || sameKind.length + unsuccessfulAttempts(claim) > WAKE_ATTEMPTS) {
		rmSync(claim, { recursive: true, force: true });
		return false;
	}
	callbacks.pending(claim, delivered);
	const reject = () => {
		callbacks.released(claim);
		if (recordUnconfirmed(claim, callbacks.failures, "wake injection failed")) {
			callbacks.blocked();
		}
	};
	const accept = () => {
		if (!existsSync(claim)) {
			callbacks.released(claim);
			return;
		}
		atomicWriteSync(join(claim, "accepted"), "1\n");
		callbacks.accepted(claim);
	};
	// A rejected injection is the delivery's side failure, and it spends the attempt as it did (`reject`).
	let rejected = false;
	const injection: SyncSideFailureSink = {
		add: (failure) => {
			rejected = true;
			callbacks.failures.add(failure);
		},
	};
	const injected = bestEffortSync(injection, "wake injection", () => {
		const sent = send();
		if (sent === undefined) {
			accept();
		}
		return sent;
	});
	if (rejected) {
		reject();
		return false;
	}
	if (injected === false) {
		callbacks.released(claim);
		rmSync(claim, { recursive: true, force: true });
		return false;
	}
	if (injected instanceof Promise) {
		// No one awaits this promise, so it ends in `bestEffort` with the delivery's sink (R-234 Decision 3 (2)).
		void bestEffort(callbacks.failures, "wake injection", () =>
			acceptOnce(injected, accept, reject, callbacks.failures),
		);
	}
	return true;
}
/**
 * Takes the claim `claim` for this process: its folder, then its owner. False when another process made the folder
 * first; any other failure goes to the caller, and a claim left without its owner is recovered once it is stale.
 */
function newClaim(claim: string): boolean {
	try {
		mkdirSync(claim);
	} catch (error) {
		if (hasCode(error, "EEXIST")) {
			return false;
		}
		throw error;
	}
	atomicWriteSync(join(claim, "owner"), `${process.pid}\n${new Date().toISOString()}\n`);
	return true;
}
/**
 * Accepts the wake `injected` once Pi took it (`accept`); when Pi rejects it, or the acceptance fails, that failure
 * goes to `failures` and the attempt is spent (`reject`), as a rejection that came at once is.
 */
async function acceptOnce(
	injected: Promise<void>,
	accept: () => void,
	reject: () => void,
	failures: SyncSideFailureSink,
): Promise<void> {
	let rejected = false;
	const injection: SyncSideFailureSink = {
		add: (failure) => {
			rejected = true;
			failures.add(failure);
		},
	};
	await bestEffort(injection, "wake injection", async () => {
		await injected;
		accept();
	});
	if (rejected) {
		reject();
	}
}
/**
 * Recovers the stale claim `claim` of a dead owner: an unaccepted one is released, an accepted one whose heartbeat is
 * stale spends one attempt (`recordUnconfirmed`, whose side failures go to `failures`). A claim another coordinator
 * recovered or confirmed first is gone, which is no failure.
 */
function recoverClaim(claim: string, failures: SyncSideFailureSink): "released" | "blocked" | undefined {
	try {
		return staleClaim(claim, failures);
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		throw error;
	}
}
function staleClaim(claim: string, failures: SyncSideFailureSink): "released" | "blocked" | undefined {
	if (!existsSync(claim) || existsSync(join(claim, "blocked"))) {
		return undefined;
	}
	if (Date.now() - statSync(claim).mtimeMs < CLAIM_STALE_MS) {
		return undefined;
	}
	if (existsSync(join(claim, "accepted"))) {
		const live = join(claim, "live");
		if (text(live) !== "closed" && existsSync(live) && Date.now() - statSync(live).mtimeMs < CLAIM_STALE_MS) {
			return undefined;
		}
		if (recordUnconfirmed(claim, failures)) {
			return "blocked";
		}
		return existsSync(claim) ? undefined : "released";
	}
	rmSync(claim, { recursive: true, force: true });
	return "released";
}
/** Writes the heartbeat of the claim `claim`; a claim confirmed or recovered since the sweep read it is gone, no failure. */
export function refreshClaim(claim: string): void {
	try {
		atomicWriteSync(join(claim, "live"), `${new Date().toISOString()}\n`);
	} catch (error) {
		if (missingPath(error)) {
			return;
		}
		throw error;
	}
}
function attemptsPath(claim: string): string {
	return join(dirname(dirname(claim)), "unconfirmed", receiptFamily(claim.slice(claim.lastIndexOf("/") + 1)));
}
function unsuccessfulAttempts(claim: string): number {
	return attemptCount(attemptsPath(claim));
}
function attemptCount(file: string): number {
	return text(file)
		.split("\n")
		.reduce((sum, line) => sum + Number(line), 0);
}
/**
 * Counts one unsuccessful attempt of the claim `claim` for `reason`, once however many processes count it, and releases
 * the claim, or keeps it blocked for a human once the attempts are used up; whether this count blocked it. A claim
 * gone, already blocked or already counted by another process counts nothing. The attempt's log line is a side
 * channel: the counted allowance and the retained claim are the durable facts, so a line that cannot be written goes
 * to `failures` (T-01).
 */
export function recordUnconfirmed(
	claim: string,
	failures: SyncSideFailureSink,
	reason = "wake turn errored, aborted or remained unconfirmed",
): boolean {
	if (!existsSync(claim) || existsSync(join(claim, "blocked"))) {
		return false;
	}
	if (!markOnce(join(claim, "unsuccessful"), "1\n")) {
		return false;
	}
	const attemptsFile = attemptsPath(claim);
	mkdirSync(dirname(attemptsFile), { recursive: true });
	// Append atomically: competing subscribers must not overwrite each other's failure.
	appendFileSync(attemptsFile, "1\n");
	const attempts = unsuccessfulAttempts(claim);
	if (attempts < WAKE_ATTEMPTS) {
		rmSync(claim, { recursive: true, force: true });
	} else if (
		!markOnce(join(claim, "blocked"), `automatic retries stopped after ${WAKE_ATTEMPTS} unsuccessful attempts\n`)
	) {
		return false;
	}
	const stopped = attempts >= WAKE_ATTEMPTS ? "; automatic retries stopped; claim retained for human recovery" : "";
	const line = `${reason}; unsuccessful wake attempt ${attempts}/${WAKE_ATTEMPTS}${stopped}`;
	bestEffortSync(failures, "wake log", () => appendWakeLog(claimedJob(claim), line));
	return attempts >= WAKE_ATTEMPTS;
}
/**
 * Writes the mark `path` of a claim with `text` exclusively: false when another process wrote it first or removed
 * the claim, so a mark is counted once; any other failure goes to the caller.
 */
function markOnce(path: string, text: string): boolean {
	try {
		atomicWriteSync(path, text, { exclusive: true });
		return true;
	} catch (error) {
		if (hasCode(error, "EEXIST") || missingPath(error)) {
			return false;
		}
		throw error;
	}
}
/** The job folder of the claim `claim`, `<job>/notify/claims/<slot>`. */
export function claimedJob(claim: string): string {
	return dirname(dirname(dirname(claim)));
}
/**
 * Removes the claim of a wake whose turn ended on the subscription limit, with no attempt counted: the limit failed,
 * not the wake (D-097 (5) (h)), and the job's `owedWake` holds its wakes until the seat sweep releases it.
 */
export function releaseOwedClaim(claim: string): void {
	rmSync(claim, { recursive: true, force: true });
}
/**
 * Records the accepted claim `claim` delivered at `delivered`; a claim another coordinator confirmed or recovered first
 * is gone, no failure, and any other failure goes to the caller.
 */
export function confirmClaim(claim: string, delivered: string): void {
	try {
		if (
			!existsSync(join(claim, "accepted")) ||
			existsSync(join(claim, "blocked")) ||
			unsuccessfulAttempts(claim) >= WAKE_ATTEMPTS
		) {
			return;
		}
		if (!existsSync(delivered)) {
			atomicRenameSync(claim, delivered);
		} else {
			rmSync(claim, { recursive: true, force: true });
		}
	} catch (error) {
		if (missingPath(error)) {
			return;
		}
		throw error;
	}
}
/** The slots delivered so far; the temp of a delivery write in progress, or left by a crash, is none. */
export function deliveredSlots(job: string): string[] {
	return slotsIn(join(job, "notify", "delivered")).filter((name) => !TEMPORARY_NAME.test(name));
}
export function claimSlots(job: string): string[] {
	return slotsIn(join(job, "notify", "claims"));
}
/**
 * The names in the folder `folder` of a job's folder, a receipt folder or the steer inbox: none when it does not exist,
 * the one expected absence (T-01). A folder that does not read, such as one the alerts' account may not read or a file
 * in its place, throws BAD_DATA naming it, never reads as no delivery, no claim or no steer, which would make a heard
 * wake look owed (R-132 Decision 10, F4) or hide a steer that never arrived (R-051 Decision 6, F2).
 */
export function slotsIn(folder: string): string[] {
	try {
		return readdirSync(folder);
	} catch (error) {
		if (hasCode(error, "ENOENT")) {
			return [];
		}
		const got = error instanceof Error ? error.message : String(error);
		throw refusedValue(folder, { field: "", expected: "a folder Limen can read", got });
	}
}
/**
 * Recovers each stale claim of `job` but those `protectedClaim` keeps (`recoverClaim`); whether one became blocked. A
 * side channel's failure of a recovery goes to `failures`.
 */
export function recoverClaims(
	job: string,
	failures: SyncSideFailureSink,
	protectedClaim: (claim: string) => boolean = () => false,
): boolean {
	let blocked = false;
	for (const slot of claimSlots(job)) {
		const claim = join(job, "notify", "claims", slot);
		if (!protectedClaim(claim) && recoverClaim(claim, failures) === "blocked") {
			blocked = true;
		}
	}
	return blocked;
}
/**
 * Writes the marker `slot` of `kind` for `job` once: true for the process that wrote it, false when it was there or
 * another process took it first; any other failure goes to the caller. A sweep asks again while a wake is in flight, so
 * a marker that is there costs no write (A-129); the exclusive write alone decides between two processes.
 */
export function claimMarker(job: string, kind: string, slot: string): boolean {
	const root = join(job, "notify", kind);
	const marker = join(root, slot);
	if (existsSync(marker)) {
		return false;
	}
	mkdirSync(root, { recursive: true });
	try {
		atomicWriteSync(marker, "1\n", { exclusive: true });
	} catch (error) {
		if (hasCode(error, "EEXIST")) {
			return false;
		}
		throw error;
	}
	return true;
}
export function deliveryExists(job: string, slot: string): boolean {
	return existsSync(join(job, "notify", "delivered", slot));
}
/**
 * Whether a wake of the family of `slot` may go out as `slot`: no slot of the family is delivered, in any session, and
 * every claim of the family in flight is `slot`'s own. A wake is the project's coordinator's, so a session that `/new`
 * started never hears again what an earlier session of it heard (A-033).
 */
export function onlyClaimOf(job: string, slot: string): boolean {
	const family = receiptFamily(slot);
	const ofFamily = (names: readonly string[]) => names.filter((name) => receiptFamily(name) === family);
	return ofFamily(deliveredSlots(job)).length === 0 && ofFamily(claimSlots(job)).every((claim) => claim === slot);
}
/** Whether a wake of the family of `slot` was delivered in any session of the project's coordinator. */
export function familyDelivered(job: string, slot: string): boolean {
	const family = receiptFamily(slot);
	return deliveredSlots(job).some((name) => receiptFamily(name) === family);
}
export function routable(job: string): boolean {
	return existsSync(join(job, "notify", "ready"));
}
/** Makes a running job that an older Limen created without the ready mark routable, as a spawn makes every job. */
export function enrollLegacyRunning(job: string): void {
	mkdirSync(join(job, "notify"), { recursive: true });
	try {
		atomicWriteSync(join(job, "notify", "ready"), "1\n", { exclusive: true });
	} catch (error) {
		// Another coordinator enrolled it first.
		if (!hasCode(error, "EEXIST")) {
			throw error;
		}
	}
}
/**
 * A note about a running job. Before R-005 a job mode that is gone wrote its ownership notes as `_uncertainty.…`; such
 * a slot of an old record is a note too, so it is never read as the completion delivery.
 */
function isAdvisorySlot(slot: string): boolean {
	return slot.startsWith("_advisory.") || slot.startsWith("_uncertainty.");
}
/** The receipt family of the notes of `source` (the D-092 note): one wake per source and session. */
export function advisoryFamily(source: AdvisorySource): `_advisory.${AdvisorySource}` {
	return `_advisory.${source}`;
}
/** The slot of a note of `source` for the session `session`; never parsed back. */
export function advisorySlot(source: AdvisorySource, session: string): string {
	return `${advisoryFamily(source)}.${session}`;
}
/**
 * The family whose receipts and attempts a slot counts in: a note's source, the start notice, or the completion. A
 * note's slot written before R-036 (`_advisory.<session>`, and `_uncertainty.…`) counts for no source.
 */
export function receiptFamily(
	slot: string,
): ReturnType<typeof advisoryFamily> | "_advisory" | "_start" | "_completion" {
	const source = ADVISORY_SOURCES.find((each) => slot.startsWith(`${advisoryFamily(each)}.`));
	if (source !== undefined) {
		return advisoryFamily(source);
	}
	if (isAdvisorySlot(slot)) {
		return "_advisory";
	}
	// A start notice from the start queue is news, never the completion delivery.
	if (slot.startsWith("_start.")) {
		return "_start";
	}
	return "_completion";
}
export function completionSlots(names: readonly string[]): string[] {
	return names.filter((name) => receiptFamily(name) === "_completion");
}
function text(path: string): string {
	if (!existsSync(path)) {
		return "";
	}
	return readFileSync(path, "utf8").trim();
}
