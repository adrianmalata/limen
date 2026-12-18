/**
 * The one clock of Limen's own time limits (T-25, R-258): a limit takes a `Clock` and reads its time and arms its timers
 * there, never on `Date.now()` and Node's timers directly. A process runs on the machine's clock, or, in test mode with
 * the test knob LIMEN_CLOCK, on the clock of the file it names, whose time only a test moves, so no load of the machine
 * passes a limit in a test and no test waits one out (T-31 (3), (4)); an in-process test hands a limit a manual clock
 * (test/manual-clock.ts). Calendar times, such as a record's stamps and a job's id, stay on `Date`.
 */
import { type FSWatcher, readFileSync, watch } from "node:fs";
import { basename, dirname } from "node:path";
import { checkValue, matching } from "./boundary.ts";
import { testKnob } from "./config.ts";
import { LimenError, SYSTEM_FAILED } from "./outcome.ts";

/** A process's time and its timers. */
export type Clock = {
	/** The time, in epoch milliseconds. */
	readonly now: () => number;
	/** Runs `run` once the time passes `ms` from now; the function it returns cancels that. */
	readonly after: (ms: number, run: () => void) => () => void;
	/**
	 * Resolves once the time passes `ms` from now; rejects with the signal's reason once `signal` aborts, at once when
	 * it already has.
	 */
	readonly sleep: (ms: number, signal?: AbortSignal) => Promise<void>;
};

/** A clock of the time `now` and the timer `after`, whose sleep waits on that timer, as every clock's does. */
function clockOf(now: Clock["now"], after: Clock["after"]): Clock {
	const sleep = (ms: number, signal?: AbortSignal): Promise<void> => {
		const { promise, resolve, reject } = Promise.withResolvers<void>();
		if (signal?.aborted) {
			reject(signal.reason);
			return promise;
		}
		const abort = () => {
			cancel();
			reject(signal?.reason);
		};
		const cancel = after(ms, () => {
			signal?.removeEventListener("abort", abort);
			resolve();
		});
		signal?.addEventListener("abort", abort, { once: true });
		return promise;
	};
	return { now, after, sleep };
}

/** The machine's clock: the system's time and Node's timers. */
export const systemClock: Clock = clockOf(
	() => Date.now(),
	(ms, run) => {
		const timer = setTimeout(run, ms);
		return () => clearTimeout(timer);
	},
);

/** What a clock file holds: one whole number of epoch milliseconds, of at most 15 digits so that it stays exact. */
const CLOCK_TIME = matching(/^\d{1,15}\n?$/, "a whole number of epoch milliseconds");

/**
 * The time the clock file `file` holds. A file that cannot be read or holds no whole number is BAD_DATA naming the file,
 * never the machine's time in its place (T-01).
 */
function fileTime(file: string): number {
	let text: string;
	try {
		text = readFileSync(file, "utf8");
	} catch (cause) {
		const why = cause instanceof Error ? cause.message : String(cause);
		throw new LimenError({ class: "environment", code: "BAD_DATA", message: `${file}: ${why}`, next: null, cause });
	}
	const time = checkValue(file, text, CLOCK_TIME);
	if (time instanceof LimenError) {
		throw time;
	}
	return Number(time);
}

/** A timer of a file clock: its deadline on the file's time and what it runs. */
type FileTimer = { readonly due: number; readonly run: () => void; live: boolean };

/**
 * The clock of the file `file`, which a test rewrites whole (src/atomic-write.ts): its time is the number the file holds,
 * and a timer fires once that number reaches the timer's deadline, the due timers earliest first. It watches the file's
 * folder only while a timer is pending, so a process with none can exit.
 */
export function fileClock(file: string): Clock {
	const name = basename(file);
	let timers: FileTimer[] = [];
	let watcher: FSWatcher | undefined;
	/** Ends the watch once no timer is pending. */
	const settle = () => {
		timers = timers.filter((timer) => timer.live);
		if (timers.length === 0) {
			watcher?.close();
			watcher = undefined;
		}
	};
	/** Fires each pending timer that the file's time reached, the earliest deadline first, once. */
	const fire = () => {
		if (timers.length > 0) {
			const time = fileTime(file);
			const due = timers.filter((timer) => timer.due <= time).sort((a, b) => a.due - b.due);
			for (const timer of due) {
				if (timer.live) {
					timer.live = false;
					timer.run();
				}
			}
		}
		settle();
	};
	const after = (ms: number, run: () => void) => {
		const timer = { due: fileTime(file) + ms, run, live: true };
		timers.push(timer);
		if (watcher === undefined) {
			watcher = watch(dirname(file), (_event, changed) => {
				if (changed === null || changed === name) {
					fire();
				}
			});
			// A failed watch would leave the timers unfired with no word, so it ends the process, naming the clock's file.
			watcher.on("error", (cause) => {
				const message = `${file}: the watch of its folder failed: ${cause.message}`;
				throw new LimenError({ class: "environment", code: SYSTEM_FAILED, message, next: null, cause });
			});
		}
		// A rewrite between the reading above and the start of the watch raises no event, so the file is read once more.
		queueMicrotask(fire);
		return () => {
			timer.live = false;
			settle();
		};
	};
	return clockOf(() => fileTime(file), after);
}

/**
 * The clock this process runs on: in test mode the file clock of the test knob LIMEN_CLOCK, else the machine's. Only
 * test mode reads the knob (`testKnob`, src/config.ts), so on the seat a process whose environment holds it runs on the
 * machine's clock (T-03).
 */
export function processClock(): Clock {
	const file = testKnob("LIMEN_CLOCK");
	return file ? fileClock(file) : systemClock;
}
