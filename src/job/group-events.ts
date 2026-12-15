// The events of a group and their delivery to its members (A-069, A-075): a finding a member or the coordinator shares,
// and each member's lifecycle, each with one receipt per member it reaches. A tool result's delivery takes every kind;
// the hold's at a team job's end only Limen's lifecycle lines and the coordinator's findings, and counts the findings
// of teams and workers, which reach a team's job in a tool result alone (D-267 (5)); a round's result names those its
// job left unread (R-221). The coordinator is no recipient: it hears the group once, by the project's wake its end
// leaves (A-080, R-206 Change 4), and reads the findings in the group's result.
import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile } from "node:fs/promises";
import { limitValue } from "../limit-registry.ts";
import { platform } from "../platform/platform.ts";
import type { GroupIdentity, GroupRun } from "./group-cabinet.ts";
import { COORDINATOR_RECIPIENT, groupLock, groupPath, readRun, saveJson } from "./group-cabinet.ts";
import { type JobRecord, readRecord } from "./record.ts";

const SHARE_CHARACTERS = limitValue("share-characters");
/** The most events, and the most characters of their text but the first event's, that one delivery holds (A-075). */
const DELIVERY_EVENTS = limitValue("group-delivery-events");
const DELIVERY_CHARACTERS = limitValue("group-delivery-characters");
const DELIVERY_ATTEMPTS = 2;
const CLAIM_STALE_MS = 30_000;
/**
 * The line breaks of Unicode that `JSON.stringify` leaves raw, as it escapes a line feed, a carriage return and every
 * other control: a delivery escapes them too, so that no text of a peer starts a line of it (A-069).
 */
const RAW_BREAKS = /[\x85\u{2028}\u{2029}]/gu;

export type GroupEvent = {
	id: string;
	at: number;
	author: string;
	team: string;
	/** `result` is the group's result to its coordinator, which a run before R-206 kept as an event; none is made now. */
	kind: "finding" | "lifecycle" | "result";
	text: string;
	target?: string;
};
export type GroupReceipt = {
	event: string;
	recipient: string;
	attempts: number;
	state: "queued" | "accepted" | "processed";
	token?: string;
	owner?: number;
	at?: number;
	observedAt?: number;
	processedAt?: number;
	uncertain?: boolean;
};
/**
 * One delivery: its token, its events, how many eligible events of its kinds it left out, its text, and the ids of the
 * findings of teams and workers that a hold's delivery counts and leaves queued, none in a tool result's, which takes
 * them.
 */
export type EventBatch = { token: string; events: GroupEvent[]; omitted: number; waiting: string[]; text: string };
/**
 * The events a delivery takes: a tool result's every kind; the hold's only those whose text Limen or the coordinator
 * wrote, and it counts the findings of teams and workers instead, whose texts reach a team's job in a tool result alone
 * (D-267 (5), A-069).
 */
export type BatchScope = "tool-result" | "hold";
/** What waits for a hold: whether an event its delivery takes may wait, and the ids of the findings it would count. */
export type HoldPending = { readonly held: boolean; readonly findings: readonly string[] };
export async function shareEvent(
	identity: GroupIdentity,
	text: string,
	kind: GroupEvent["kind"] = "finding",
	target?: string,
): Promise<GroupEvent> {
	if (!text.trim() || text.length > SHARE_CHARACTERS) {
		throw new Error(`group share requires 1–${SHARE_CHARACTERS} characters; link larger artifacts`);
	}
	return groupLock(groupPath(identity.run), async () => {
		const run = await readRun(identity.run.root, identity.run.id);
		if (run.closed) {
			throw new Error("group is closed");
		}
		if (target && !run.teams.includes(target)) {
			throw new Error("the team to share with is not in the roster");
		}
		const directory = `${groupPath(run)}/events`;
		await mkdir(directory, { recursive: true });
		const count = (await readdir(directory)).filter((name) => name.endsWith(".json")).length;
		const event: GroupEvent = {
			id: `${String(count + 1).padStart(8, "0")}-${randomUUID()}`,
			at: Date.now(),
			author: identity.recipient,
			team: identity.member?.team ?? COORDINATOR_RECIPIENT,
			kind,
			text,
			...(target ? { target } : {}),
		};
		await saveJson(`${directory}/${event.id}.json`, event);
		await queueEvent(run, event);
		return event;
	});
}
export async function groupEvents(run: GroupRun): Promise<GroupEvent[]> {
	const directory = `${groupPath(run)}/events`;
	const names = (await readdir(directory).catch(() => [])).filter((name) => name.endsWith(".json")).sort();
	return (
		await Promise.all(
			names.map(async (name) => JSON.parse(await readFile(`${directory}/${name}`, "utf8")) as GroupEvent),
		)
	).sort((left, right) => left.at - right.at || left.id.localeCompare(right.id));
}
export async function syncLifecycle(run: GroupRun, mode: "skip" | "wait" = "wait"): Promise<void> {
	const current = await readRun(run.root, run.id);
	if (!(await lifecycleChanges(current)).length) {
		return;
	}
	const sweep = async () => sweepLifecycle(await readRun(run.root, run.id));
	if (mode === "skip") {
		await groupLock(groupPath(run), sweep, "skip");
	} else {
		await groupLock(groupPath(run), sweep, "wait");
	}
}

/**
 * The member fields the group mirrors (`<member>-state.json`, `<member>-advisory.json`), as the member's record holds
 * them: the state, "" while the job only starts, and the advisory's text. An uncertain stall observation stays in the
 * job record for the operator; peers only hear real lifecycle changes.
 */
function mirrored(record: JobRecord | undefined): { readonly state: string; readonly advisory: string } {
	const advisory = record?.advisory?.text ?? "";
	return {
		state: !record || record.state === "starting" ? "" : record.state,
		advisory: advisory.startsWith("tool stall observation uncertain") ? "" : advisory,
	};
}
async function lifecycleChanges(run: GroupRun) {
	const changes = [];
	for (const member of run.members) {
		const observed = mirrored(await readRecord(`${run.root}/.limen/jobs/${member.id}`));
		for (const field of ["state", "advisory"] as const) {
			const marker = `${groupPath(run)}/${member.id}-${field}.json`;
			const saved = JSON.parse(await readFile(marker, "utf8").catch(() => '""')) as
				| string
				| { value: string; event?: GroupEvent };
			const previous = typeof saved === "string" ? { value: saved } : saved;
			const value = observed[field];
			if (previous.event || previous.value !== value) {
				changes.push({ member, field, marker, previous, value });
			}
		}
	}
	return changes;
}

async function sweepLifecycle(run: GroupRun): Promise<void> {
	const changes = await lifecycleChanges(run);
	if (!changes.length) {
		return;
	}
	await mkdir(`${groupPath(run)}/events`, { recursive: true });
	for (const { member, field, marker, previous, value } of changes) {
		if (previous.event) {
			await finishLifecycle(run, marker, previous.value, previous.event);
		}
		if (previous.value === value) {
			continue;
		}
		// A team hears its own jobs start and end; other teams hear only findings.
		const event: GroupEvent = {
			id: `lifecycle-${member.id}-${field}-${randomUUID()}`,
			at: Date.now(),
			author: member.id,
			team: member.team,
			kind: "lifecycle",
			text: `${member.role} ${member.id}: ${field} ${value || "cleared"}`,
			target: member.team,
		};
		// Persist the occurrence before sharing it, so an interrupted sweep resumes the same event.
		await saveJson(marker, { value, event });
		await finishLifecycle(run, marker, value, event);
	}
}
async function finishLifecycle(run: GroupRun, marker: string, value: string, event: GroupEvent): Promise<void> {
	const path = `${groupPath(run)}/events/${event.id}.json`;
	if (!(await readFile(path, "utf8").catch(() => ""))) {
		await saveJson(path, event);
	}
	await queueEvent(run, event);
	await saveJson(marker, { value });
}
const receiptPath = (run: GroupRun, recipient: string, event: string): string =>
	`${groupPath(run)}/receipts/${recipient}/${event}.json`;
async function receipt(run: GroupRun, recipient: string, event: string): Promise<GroupReceipt> {
	return JSON.parse(
		await readFile(receiptPath(run, recipient, event), "utf8").catch(() =>
			JSON.stringify({ event, recipient, attempts: 0, state: "queued" }),
		),
	) as GroupReceipt;
}
/**
 * Queues `event` for each member of `run` it reaches: every member but its author, or the team it targets. The
 * coordinator is no recipient (A-080, R-206 Change 4): it gets no turn per finding, and reads them in the group's
 * result.
 */
async function queueEvent(run: GroupRun, event: GroupEvent): Promise<void> {
	for (const recipient of run.members) {
		if (recipient.id === event.author || (event.target && recipient.team !== event.target)) {
			continue;
		}
		const directory = `${groupPath(run)}/receipts/${recipient.id}`;
		await mkdir(directory, { recursive: true });
		const path = `${directory}/${event.id}.json`;
		if (!(await readFile(path, "utf8").catch(() => ""))) {
			await saveJson(path, { event: event.id, recipient: recipient.id, attempts: 0, state: "queued" });
		}
	}
}

/** The recipient and every member it continues, through recorded parents. */
function recipientAncestry(identity: GroupIdentity): Set<string> {
	const ancestry = new Set<string>([identity.recipient]);
	let parent = identity.member?.parent;
	while (parent && !ancestry.has(parent)) {
		ancestry.add(parent);
		parent = identity.run.members.find((member) => member.id === parent)?.parent;
	}
	return ancestry;
}
/**
 * Whether `event` is for `identity`, whose line of continued members is `ancestry`: none of them wrote it, and it
 * targets no other team; a recipient that is no member gets no lifecycle line.
 */
function reaches(identity: GroupIdentity, ancestry: ReadonlySet<string>, event: GroupEvent): boolean {
	const elsewhere = identity.member
		? event.target && event.target !== identity.member.team
		: event.kind === "lifecycle";
	return !(ancestry.has(event.author) || elsewhere);
}
/** Whether the hold's delivery takes `event`: a lifecycle line, whose text is Limen's, or a finding of the coordinator. */
function heldKind(event: GroupEvent): boolean {
	return event.kind === "lifecycle" || (event.kind === "finding" && event.author === COORDINATOR_RECIPIENT);
}
/** Whether `event` is a finding of a team or a worker, which the hold counts and leaves for a tool result. */
function memberFinding(event: GroupEvent): boolean {
	return event.kind === "finding" && event.author !== COORDINATOR_RECIPIENT;
}
async function eligibleEvents(identity: GroupIdentity, now: number) {
	const ancestry = recipientAncestry(identity);
	const eligible = [];
	for (const event of await groupEvents(identity.run)) {
		if (!reaches(identity, ancestry, event)) {
			continue;
		}
		const recorded = await receipt(identity.run, identity.recipient, event.id);
		if (recorded.state === "processed" || recorded.attempts >= DELIVERY_ATTEMPTS) {
			continue;
		}
		if (
			recorded.token &&
			(((recorded.owner ?? 0) > 0 && platform.processAlive(recorded.owner ?? 0)) ||
				now - (recorded.at ?? now) < CLAIM_STALE_MS)
		) {
			continue;
		}
		if (!(await processedByAncestor(identity, ancestry, event.id))) {
			eligible.push({ event, recorded });
		}
	}
	return eligible;
}
/** Continuation inherits only proven processing, never its predecessor's failed attempts. */
async function processedByAncestor(
	identity: GroupIdentity,
	ancestry: ReadonlySet<string>,
	eventId: string,
): Promise<boolean> {
	for (const ancestor of ancestry) {
		if (ancestor !== identity.recipient && (await receipt(identity.run, ancestor, eventId)).state === "processed") {
			return true;
		}
	}
	return false;
}
/**
 * Whether a batch may wait for `identity`: a member's lifecycle change that no sweep shared yet, or an event that is
 * eligible for it at `now`. It reads without the group's lock, so `acceptBatch` takes the lock only when one may.
 */
async function batchPending(identity: GroupIdentity, now: number): Promise<boolean> {
	const current = await readRun(identity.run.root, identity.run.id);
	return (await lifecycleChanges(current)).length > 0 || (await eligibleEvents(identity, now)).length > 0;
}
/**
 * What waits for the hold of `identity` at `now`: whether a lifecycle change that no sweep shared yet or an eligible
 * event the hold's delivery takes may wait, and the ids of the eligible findings of teams and workers. It reads
 * without the group's lock, so a hold whose look skipped a held lock tells a batch behind the lock from none (R-207
 * Decision 5), and a hold takes the lock only when an event it gives or a finding it has not counted waits (R-221).
 */
export async function holdPending(identity: GroupIdentity, now = Date.now()): Promise<HoldPending> {
	const current = await readRun(identity.run.root, identity.run.id);
	const eligible = await eligibleEvents(identity, now);
	return {
		held: (await lifecycleChanges(current)).length > 0 || eligible.some(({ event }) => heldKind(event)),
		findings: eligible.flatMap(({ event }) => (memberFinding(event) ? [event.id] : [])),
	};
}
/**
 * The findings that reach `identity` and that neither it nor a member it continues processed, the coordinator's
 * included, in their order: what a team's job whose run ended left unread, for its round's result (R-221, trap 2).
 * Its job has ended, so neither the attempts of a finding's delivery nor a lease its process left hides one.
 */
export async function unreadFindings(identity: GroupIdentity): Promise<GroupEvent[]> {
	const ancestry = recipientAncestry(identity);
	const unread: GroupEvent[] = [];
	for (const event of await groupEvents(identity.run)) {
		if (event.kind !== "finding" || !reaches(identity, ancestry, event)) {
			continue;
		}
		const recorded = await receipt(identity.run, identity.recipient, event.id);
		if (recorded.state !== "processed" && !(await processedByAncestor(identity, ancestry, event.id))) {
			unread.push(event);
		}
	}
	return unread;
}
/**
 * The next delivery of the events of `scope` eligible for `identity` at `now`, each leased by its token, within one
 * delivery's bounds (A-075); a hold's counts the eligible findings of teams and workers and leaves them queued, so it
 * holds no event and only the count when no other waits (D-267 (5)). None when nothing waits, or when `mode` is
 * `skip` and another process holds the group's lock.
 */
export async function acceptBatch(
	identity: GroupIdentity,
	now = Date.now(),
	mode: "skip" | "wait" = "wait",
	scope: BatchScope = "tool-result",
): Promise<EventBatch | undefined> {
	if (!(await batchPending(identity, now))) {
		return;
	}
	const held = scope === "hold";
	// Delivery and the sharing of lifecycle events take one opportunistic hold, never two sweeps per tick.
	const accept = async () => {
		await sweepLifecycle(await readRun(identity.run.root, identity.run.id));
		const eligible = await eligibleEvents(identity, now);
		const offered = held ? eligible.filter(({ event }) => heldKind(event)) : eligible;
		const waiting = held ? eligible.flatMap(({ event }) => (memberFinding(event) ? [event.id] : [])) : [];
		const selected: GroupEvent[] = [];
		const token = randomUUID();
		let characters = 0,
			omitted = 0;
		await mkdir(`${groupPath(identity.run)}/receipts/${identity.recipient}`, { recursive: true });
		for (const { event, recorded } of offered) {
			// The first event always goes, so a group result longer than the bound still reaches the coordinator whole.
			const full = selected.length > 0 && characters + event.text.length > DELIVERY_CHARACTERS;
			if (selected.length >= DELIVERY_EVENTS || full) {
				omitted++;
				continue;
			}
			characters += event.text.length;
			selected.push(event);
			await saveJson(receiptPath(identity.run, identity.recipient, event.id), {
				...recorded,
				attempts: recorded.attempts + 1,
				state: "queued",
				token,
				owner: process.pid,
				at: now,
				uncertain: Boolean(recorded.token),
			});
		}
		if (!(selected.length || waiting.length)) {
			return;
		}
		const count = held ? waiting.length : undefined;
		return { token, events: selected, omitted, waiting, text: deliveryText(identity, token, selected, omitted, count) };
	};
	return mode === "skip"
		? groupLock(groupPath(identity.run), accept, "skip")
		: groupLock(groupPath(identity.run), accept, "wait");
}
/**
 * The text of the delivery `token` of `events` to `identity`, with `omitted` eligible events left out (A-069): the
 * header, alone on its line, from which the hook reads the token, then one JSON line with each event's team, job, kind,
 * the length of its text and the text, the count left out, in a hold's delivery the count `waiting` of the findings
 * of teams and workers that a tool result carries (D-267 (5)), the cabinet's events folder that keeps the events left
 * out when there are any, and the recipient's receipts folder. Every text a model wrote stands in a JSON string, and no
 * prose of Limen's stands beside it for a text to imitate.
 */
function deliveryText(
	identity: GroupIdentity,
	token: string,
	events: readonly GroupEvent[],
	omitted: number,
	waiting: number | undefined,
): string {
	const cabinet = groupPath(identity.run);
	const data = {
		events: events.map((event) => ({
			author: event.team,
			job: event.author,
			kind: event.kind,
			length: event.text.length,
			text: event.text,
		})),
		omitted,
		...(waiting === undefined ? {} : { findingsForToolResult: waiting }),
		...(omitted > 0 ? { retained: `${cabinet}/events` } : {}),
		evidence: `${cabinet}/receipts/${identity.recipient}`,
	};
	return `[limen-group-delivery:${token}]\n${escapedJson(data)}`;
}
/**
 * `value` as one line of JSON, every line break escaped, Unicode's that `JSON.stringify` leaves raw too, so that no text
 * a peer wrote starts a line of what holds it: a delivery, or the findings of the group's result (A-069).
 */
export function escapedJson(value: unknown): string {
	const escaped = (character: string) => `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`;
	return JSON.stringify(value).replace(RAW_BREAKS, escaped);
}
export async function acceptTransport(identity: GroupIdentity, token: string): Promise<void> {
	await recordBatch(identity, token, "accepted");
}
export async function observeBatch(identity: GroupIdentity, token: string, processed: boolean): Promise<void> {
	await recordBatch(identity, token, processed ? "processed" : "observed");
}
async function recordBatch(
	identity: GroupIdentity,
	token: string,
	stage: "accepted" | "observed" | "processed",
): Promise<void> {
	await groupLock(groupPath(identity.run), async () => {
		const directory = `${groupPath(identity.run)}/receipts/${identity.recipient}`;
		for (const name of await readdir(directory).catch(() => [])) {
			const path = `${directory}/${name}`;
			const value = JSON.parse(await readFile(path, "utf8")) as GroupReceipt;
			if (value.token !== token || value.state === "processed") {
				continue;
			}
			await saveJson(path, {
				...value,
				owner: process.pid,
				state: stage === "processed" ? "processed" : "accepted",
				uncertain: false,
				...(stage !== "accepted" ? { observedAt: value.observedAt ?? Date.now() } : {}),
				...(stage === "processed" ? { processedAt: Date.now() } : {}),
			});
		}
	});
}
export async function releaseBatch(identity: GroupIdentity, token: string): Promise<void> {
	await groupLock(groupPath(identity.run), async () => {
		const directory = `${groupPath(identity.run)}/receipts/${identity.recipient}`;
		for (const name of await readdir(directory).catch(() => [])) {
			const path = `${directory}/${name}`;
			const value = JSON.parse(await readFile(path, "utf8")) as GroupReceipt;
			if (value.token === token && value.state !== "processed") {
				await saveJson(path, { ...value, owner: 0, at: 0, uncertain: true });
			}
		}
	});
}
