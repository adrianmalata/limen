// The events of a group and their delivery to its members (A-069, A-075): a finding a member or the coordinator shares,
// and each member's lifecycle, each with one receipt per member it reaches. A tool result's delivery takes every kind;
// the hold's at a team job's end only Limen's lifecycle lines and the coordinator's findings, and counts the findings
// of teams and workers, which reach a team's job in a tool result alone (D-267 (5)); a round's result names those its
// job left unread (R-221). The coordinator is no recipient: it hears the group once, by the project's wake its end
// leaves (A-080, R-206 Change 4), and reads the findings in the group's result. A share is an operation of T-38
// (`shareOperation`). Any process of the account can write the group's files, so an event, a member's lifecycle
// marker and a receipt are read only through their validators (`eventOf`, `markerOf`, `receiptOf`, T-27 (2)), and a
// file that is not there is an explicit absence (T-01).
import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile } from "node:fs/promises";
import {
	at,
	boolean,
	either,
	matching,
	numberIn,
	object,
	oneOf,
	optional,
	parseJson,
	string,
	type Validator,
} from "../boundary.ts";
import { limitValue } from "../limit-registry.ts";
import { type Operation, runOperation } from "../operation.ts";
import { LimenError, refused, usageError } from "../outcome.ts";
import { limenCommand } from "../parser.ts";
import { platform } from "../platform/platform.ts";
import { missingPath } from "../system-error.ts";
import type { GroupIdentity, GroupRun } from "./group-registry.ts";
import { COORDINATOR_RECIPIENT, groupLock, groupPath, readRun, saveJson } from "./group-registry.ts";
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

/** The author of a share and its text, which the share's validate reads first: a member of the group or its coordinator. */
export type ShareAuthor = { readonly identity: GroupIdentity; readonly text: string };
/** What a share's validate decided: who shares, its text, the event's kind, and the one team it is for, if any. */
type SharePlan = ShareAuthor & { readonly kind: GroupEvent["kind"]; readonly target: string | undefined };

/**
 * `limen group share` as an operation of T-38 (src/operation.ts). Its validate reads the author and the text that
 * `author` gives, refuses a text that is blank or longer than the registry's bound (SHARE_LENGTH, a usage error), and
 * holds that the group is open and that the team `target` names is in its roster (`openFor`). Its apply runs under the
 * group's launch lock, which a close takes to write the run closed, so a group closed after validate ends the share in
 * STATE_CHANGED with no event written (T-38 (2)); `again` is the share's own command line, the `next` of that end.
 */
export function shareOperation(
	author: () => Promise<ShareAuthor>,
	target: string | undefined,
	kind: GroupEvent["kind"] = "finding",
	again: string | null = null,
): Operation<SharePlan, GroupEvent> {
	return {
		validate: async (view) => {
			const { identity, text } = await author();
			if (!text.trim() || text.length > SHARE_CHARACTERS) {
				throw usageError(
					"SHARE_LENGTH",
					`group share requires 1–${SHARE_CHARACTERS} characters; link larger artifacts`,
				);
			}
			const { run } = identity;
			await view.hold(`group ${run.feature} (${run.id})`, () => openFor(identity, target));
			return { identity, text, kind, target };
		},
		lock: ({ identity }) => ({ folder: `${groupPath(identity.run)}/launch` }),
		apply: (plan) => writeShare(plan),
		again,
	};
}

/** Shares `text` of `kind` as `identity` with every other team, or with the team `target` alone (`shareOperation`). */
export async function shareEvent(
	identity: GroupIdentity,
	text: string,
	kind: GroupEvent["kind"] = "finding",
	target?: string,
): Promise<GroupEvent> {
	return runOperation(shareOperation(async () => ({ identity, text }), target, kind));
}

/**
 * That the group of `identity` is open and has the team `target` in its roster, read now: GROUP_CLOSED for a closed
 * group, which takes no finding, and GROUP_TEAM_UNKNOWN, with the status that lists the roster, for a team it lacks.
 */
async function openFor(identity: GroupIdentity, target: string | undefined): Promise<string> {
	const run = await readRun(identity.run.root, identity.run.id);
	const of = `group ${run.feature} (${run.id})`;
	if (run.closed) {
		throw refused("GROUP_CLOSED", `${of} is closed, so it takes no finding`);
	}
	if (target && !run.teams.includes(target)) {
		// A member's group comes from its environment, so its status names no group (MEMBER_GROUP_ID).
		const status = limenCommand("group status", { positionals: identity.member ? [] : [run.id] });
		throw refused("GROUP_TEAM_UNKNOWN", `${target} is not in the roster of ${of}; run ${status}`, status);
	}
	return "open";
}

/**
 * The writes of a share, under the group's lock, which every write of its events and receipts takes: the event,
 * numbered after the events there, then a receipt for each member it reaches (`queueEvent`).
 */
async function writeShare({ identity, text, kind, target }: SharePlan): Promise<GroupEvent> {
	return groupLock(groupPath(identity.run), async () => {
		const run = await readRun(identity.run.root, identity.run.id);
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

/** The group's events in their order, each read through its validator (`eventOf`); a group with none has no folder. */
export async function groupEvents(run: GroupRun): Promise<GroupEvent[]> {
	const directory = `${groupPath(run)}/events`;
	const names = (await namesIn(directory)).filter((name) => name.endsWith(".json")).sort();
	return (await Promise.all(names.map((name) => readEvent(`${directory}/${name}`)))).sort(
		(left, right) => left.at - right.at || left.id.localeCompare(right.id),
	);
}

/** The event of the file `file`, or its BAD_DATA, which names the file, the field and what it expected (T-27 (2)). */
async function readEvent(file: string): Promise<GroupEvent> {
	const event = parseJson(file, await readFile(file, "utf8"), eventOf);
	if (event instanceof LimenError) {
		throw event;
	}
	return event;
}

/** The names in the folder `directory`, none when it is not there (an expected absence, T-01); any other failure goes on. */
async function namesIn(directory: string): Promise<string[]> {
	try {
		return await readdir(directory);
	} catch (error) {
		if (missingPath(error)) {
			return [];
		}
		throw error;
	}
}

/** The text of the file `path`, or undefined when it is not there (an expected absence, T-01); any other failure goes on. */
async function presentText(path: string): Promise<string | undefined> {
	try {
		return await readFile(path, "utf8");
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		throw error;
	}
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
			const previous = await readMarker(marker);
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
	if (!(await presentText(path))) {
		await saveJson(path, event);
	}
	await queueEvent(run, event);
	await saveJson(marker, { value });
}

/** A member field's marker: the value the group last shared, and the event of a sweep that has not finished sharing it. */
type Marker = { readonly value: string; readonly event?: GroupEvent };

/**
 * The marker of the file `marker`, read through its validator (`markerOf`): a member whose field no sweep shared yet has
 * no marker, which reads as the value "" (an expected absence, T-01); a file of another form is its BAD_DATA.
 */
async function readMarker(marker: string): Promise<Marker> {
	const text = await presentText(marker);
	if (text === undefined) {
		return { value: "" };
	}
	const read = parseJson(marker, text, markerOf);
	if (read instanceof LimenError) {
		throw read;
	}
	return read;
}

const receiptPath = (run: GroupRun, recipient: string, event: string): string =>
	`${groupPath(run)}/receipts/${recipient}/${event}.json`;

/**
 * The receipt of `event` for `recipient` in `run`: its file read through its validator (`readReceipt`), or a queued one
 * with no attempt when no delivery made it yet (an expected absence, T-01).
 */
async function receipt(run: GroupRun, recipient: string, event: string): Promise<GroupReceipt> {
	const file = receiptPath(run, recipient, event);
	const text = await presentText(file);
	return text === undefined ? { event, recipient, attempts: 0, state: "queued" } : readReceipt(file, text);
}

/** The receipt `text` of the file `file`, or its BAD_DATA, which names the file, the field and what it expected. */
function readReceipt(file: string, text: string): GroupReceipt {
	const read = parseJson(file, text, receiptOf);
	if (read instanceof LimenError) {
		throw read;
	}
	return read;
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
		if (!(await presentText(path))) {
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
 * Decision 5), and a hold takes the lock only when an event it gives or a finding it has not counted waits (R-221). It
 * reads the changes before the events: a sweep of another process, such as a worker's own finisher, moves a member's
 * end from the one to the other, so the other order can miss an end shared between the two reads (A-126).
 */
export async function holdPending(identity: GroupIdentity, now = Date.now()): Promise<HoldPending> {
	const current = await readRun(identity.run.root, identity.run.id);
	const changes = await lifecycleChanges(current);
	const eligible = await eligibleEvents(identity, now);
	return {
		held: changes.length > 0 || eligible.some(({ event }) => heldKind(event)),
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
 * of teams and workers that a tool result carries (D-267 (5)), the group's events folder that keeps the events left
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
	const group = groupPath(identity.run);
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
		...(omitted > 0 ? { retained: `${group}/events` } : {}),
		evidence: `${group}/receipts/${identity.recipient}`,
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
		for (const name of await namesIn(directory)) {
			const path = `${directory}/${name}`;
			const value = readReceipt(path, await readFile(path, "utf8"));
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
		for (const name of await namesIn(directory)) {
			const path = `${directory}/${name}`;
			const value = readReceipt(path, await readFile(path, "utf8"));
			if (value.token === token && value.state !== "processed") {
				await saveJson(path, { ...value, owner: 0, at: 0, uncertain: true });
			}
		}
	});
}

// The validators of the group's files (src/boundary.ts). They are functions, not values built when the module loads, so
// that the order in which src/boundary.ts and this module load does not matter.

/** The fields of an event's file, as every Limen since groups wrote it, and of no other. */
const EVENT_FIELDS = ["id", "at", "author", "team", "kind", "text", "target"];
const EVENT_KINDS: readonly GroupEvent["kind"][] = ["finding", "lifecycle", "result"];
/** The fields of a receipt's file, as every delivery writes it, and of no other. */
const RECEIPT_FIELDS = [
	"event",
	"recipient",
	"attempts",
	"state",
	"token",
	"owner",
	"at",
	"observedAt",
	"processedAt",
	"uncertain",
];
const RECEIPT_STATES: readonly GroupReceipt["state"][] = ["queued", "accepted", "processed"];

/** A time in milliseconds, a count of attempts or a pid: a whole number of at least 0. */
function wholeNumber(value: unknown, field: string): number {
	return numberIn({ integer: true, min: 0 })(value, field);
}

/**
 * An event's id, which names its file and the file of each receipt of it, so it holds no `/` and is no `.` or `..`:
 * the shares', the sweeps' and the older results' ids are all of this form.
 */
function eventId(value: unknown, field: string): string {
	return matching(/^[A-Za-z0-9][\w.-]*$/, "an id of letters, digits, dots, underscores and hyphens")(value, field);
}

/** An event as its file holds it: each field of `GroupEvent` of its form, and no other. */
function eventOf(value: unknown, field: string): GroupEvent {
	const fields = object(EVENT_FIELDS)(value, field);
	const read = <T>(name: string, validator: Validator<T>): T => validator(fields.get(name), at(field, name));
	const target = read("target", optional(string));
	return {
		id: read("id", eventId),
		at: read("at", wholeNumber),
		author: read("author", string),
		team: read("team", string),
		kind: read("kind", oneOf(EVENT_KINDS)),
		text: read("text", string),
		...(target === undefined ? {} : { target }),
	};
}

/** The marker an older Limen wrote, its value alone. */
function bareMarker(value: unknown, field: string): Marker {
	return { value: string(value, field) };
}

/** The marker a sweep writes: its value, and the event it shares while it shares it. */
function sharedMarker(value: unknown, field: string): Marker {
	const fields = object(["value", "event"])(value, field);
	const shared = string(fields.get("value"), at(field, "value"));
	const event = optional(eventOf)(fields.get("event"), at(field, "event"));
	return event === undefined ? { value: shared } : { value: shared, event };
}

/** A member field's marker as its file holds it: a value alone, or a value with the event a sweep shares. */
function markerOf(value: unknown, field: string): Marker {
	return either(bareMarker, sharedMarker)(value, field);
}

/** A receipt as its file holds it: each field of `GroupReceipt` of its form, and no other. */
function receiptOf(value: unknown, field: string): GroupReceipt {
	const fields = object(RECEIPT_FIELDS)(value, field);
	const read = <T>(name: string, validator: Validator<T>): T => validator(fields.get(name), at(field, name));
	const required: GroupReceipt = {
		event: read("event", eventId),
		recipient: read("recipient", string),
		attempts: read("attempts", wholeNumber),
		state: read("state", oneOf(RECEIPT_STATES)),
	};
	const token = read("token", optional(string));
	const owner = read("owner", optional(wholeNumber));
	const leased = read("at", optional(wholeNumber));
	const observedAt = read("observedAt", optional(wholeNumber));
	const processedAt = read("processedAt", optional(wholeNumber));
	const uncertain = read("uncertain", optional(boolean));
	return {
		...required,
		...(token === undefined ? {} : { token }),
		...(owner === undefined ? {} : { owner }),
		...(leased === undefined ? {} : { at: leased }),
		...(observedAt === undefined ? {} : { observedAt }),
		...(processedAt === undefined ? {} : { processedAt }),
		...(uncertain === undefined ? {} : { uncertain }),
	};
}
