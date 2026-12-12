// The one module of the seat's usage reading, `~/.limen/usage.json` (T-25 (1), D-165): its path, its format, its
// writer, its reader, the age by which a reading holds, and the reset a resume takes from it (A-016 (4)). One user
// timer of the agents' account writes it every 2 minutes (seat/usage-poll.ts), the usage endpoint's budget of one
// request per 2 minutes per account (A-047), and Limen's readers only read the file and check its age: the quota
// resume, the research step's re-queue (R-216) and the coordinator's Polish status line (hook/statusline.ts), all by
// `isFresh`, so they never disagree about whether a reading holds (D-174). A reset read here is used only where the
// provider's text named none and is never written into a record as its reset, since a record's reset is that text
// alone (A-016 (1)); a research question's record keeps only the time of its re-queue. The alerts read only the last
// request's failure, to ring a login of the agents' account that is lost (seat/alerts.ts, R-192).
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { atomicWrite, makeDurableFolder } from "../atomic-write.ts";
import { at, isoTime, nullOr, numberIn, object, oneOf, optional, parseJson, string } from "../boundary.ts";
import { environmentError, type LimenError } from "../outcome.ts";
import { hasCode } from "../system-error.ts";
import { seatDir } from "./seat.ts";

export const USAGE_FILE = "usage.json";
/** How old a reading may be and still hold, for a resume's reset and the status line: five periods of the timer. */
export const USAGE_FRESH_MS = 10 * 60_000;
/** The utilization, in percent, at which a window holds the subscription at its limit. */
const FULL = 100;

/** One window of the subscription's limit: how much of it is used, in percent, and when it resets, if known. */
export type UsageWindow = { readonly utilization: number; readonly resetsAt: string | null };
/** The windows a reading holds; null for each until a request succeeded. */
export type UsageWindows = { readonly fiveHour: UsageWindow | null; readonly sevenDay: UsageWindow | null };
/**
 * Why the last request gave no reading: a code of seat/usage-poll.ts and its words. Only `TOKEN_EXPIRED` sets
 * `expiredAt`, the ISO time its token expired, which the alerts compare with the engine work after it (R-192); a
 * file written before it has none and still reads.
 */
export type UsageFailure = { readonly code: string; readonly detail: string; readonly expiredAt?: string };
/**
 * `usage.json`, version 1: the time of the last request, its failure or null, and the time and the windows of the last
 * reading that succeeded, kept through the failures after it, so a reader knows the reading's age from `readAt`. A
 * failure's `expiredAt` came after the version's first form, as an optional field, as `record.json`'s fields do.
 */
export type UsageReading = {
	readonly version: 1;
	readonly attemptedAt: string;
	readonly failure: UsageFailure | null;
	readonly readAt: string | null;
	readonly windows: UsageWindows;
};

/** The usage reading's file in the seat folder `folder`, the agents' `~/.limen` by default. */
export const usageFile = (folder: string = seatDir()): string => join(folder, USAGE_FILE);

/** Writes `reading` to `path` in one atomic write (A-022), making its folder first when the seat has none yet. */
export async function writeUsage(path: string, reading: UsageReading): Promise<void> {
	await makeDurableFolder(dirname(path));
	await atomicWrite(path, `${JSON.stringify(reading, null, "\t")}\n`);
}

/**
 * The reading at `path`: undefined when no file is there (ENOENT), the one expected absence (T-01); the typed BAD_DATA
 * when its text is not version 1 of the format (T-27 (2)); USAGE_UNREADABLE, the environment's, for any other failure
 * to read it. A caller treats either error as no reading and names it.
 */
export async function readUsage(path: string = usageFile()): Promise<UsageReading | LimenError | undefined> {
	let text: string;
	try {
		text = await readFile(path, "utf8");
	} catch (error) {
		if (hasCode(error, "ENOENT")) {
			return undefined;
		}
		const reason = error instanceof Error ? error.message : String(error);
		return environmentError("USAGE_UNREADABLE", `cannot read ${path}: ${reason}`);
	}
	return parseJson(path, text, readingOf);
}

/**
 * Whether `reading` holds at the epoch time `now`: a request succeeded, and its reading was taken at most
 * `USAGE_FRESH_MS` before `now` and not after it (R-059 Decision 3). The one age rule of the quota resume and the
 * status line.
 */
export function isFresh(reading: UsageReading, now: number): reading is UsageReading & { readonly readAt: string } {
	const age = reading.readAt === null ? Number.NaN : now - Date.parse(reading.readAt);
	return age >= 0 && age <= USAGE_FRESH_MS;
}

/**
 * The reset that `reading` gives at the epoch time `now`, for a job or an owed wake whose provider's text named none
 * (A-016 (4)) and that stopped at the ISO time `stoppedAt`: null unless the reading holds (`isFresh`) and was not taken
 * before `stoppedAt`, since an earlier reading cannot say when the limit that stopped it ends (R-059 Decision 7); else
 * the latest reset among the windows used to 100 % or more, null when one of them has no reset; and the reading's own
 * time when no window is full, since the limit was over as of that reading.
 */
export function usageReset(reading: UsageReading, now: number, stoppedAt: string): string | null {
	if (!isFresh(reading, now) || !(Date.parse(reading.readAt) - Date.parse(stoppedAt) >= 0)) {
		return null;
	}
	const { readAt, windows } = reading;
	let latest: string | undefined;
	for (const window of [windows.fiveHour, windows.sevenDay]) {
		if (window === null || window.utilization < FULL) {
			continue;
		}
		if (window.resetsAt === null) {
			return null;
		}
		latest = latest === undefined || Date.parse(window.resetsAt) > Date.parse(latest) ? window.resetsAt : latest;
	}
	return latest ?? readAt;
}

// The validators of the format (src/boundary.ts). They are functions, not values built when the module loads, so that
// the order in which src/boundary.ts and this module load does not matter.

function readingOf(value: unknown, field: string): UsageReading {
	const fields = object(["version", "attemptedAt", "failure", "readAt", "windows"])(value, field);
	const windows = object(["fiveHour", "sevenDay"])(fields.get("windows"), at(field, "windows"));
	return {
		version: oneOf([1])(fields.get("version"), at(field, "version")),
		attemptedAt: isoTime(fields.get("attemptedAt"), at(field, "attemptedAt")),
		failure: nullOr(usageFailureOf)(fields.get("failure"), at(field, "failure")),
		readAt: nullOr(isoTime)(fields.get("readAt"), at(field, "readAt")),
		windows: {
			fiveHour: nullOr(usageWindowOf)(windows.get("fiveHour"), at(field, "windows.fiveHour")),
			sevenDay: nullOr(usageWindowOf)(windows.get("sevenDay"), at(field, "windows.sevenDay")),
		},
	};
}

function usageFailureOf(value: unknown, field: string): UsageFailure {
	const fields = object(["code", "detail", "expiredAt"])(value, field);
	const expiredAt = optional(isoTime)(fields.get("expiredAt"), at(field, "expiredAt"));
	return {
		code: string(fields.get("code"), at(field, "code")),
		detail: string(fields.get("detail"), at(field, "detail")),
		...(expiredAt === undefined ? {} : { expiredAt }),
	};
}

function usageWindowOf(value: unknown, field: string): UsageWindow {
	const fields = object(["utilization", "resetsAt"])(value, field);
	return {
		utilization: numberIn({ min: 0 })(fields.get("utilization"), at(field, "utilization")),
		resetsAt: nullOr(isoTime)(fields.get("resetsAt"), at(field, "resetsAt")),
	};
}
