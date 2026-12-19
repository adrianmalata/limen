/**
 * The one clock of Limen's own time limits (T-25, R-258): a limit takes a `Clock` and reads its time and arms its timers
 * there, never on `Date.now()` and Node's timers directly. A process runs on the machine's clock, or, in test mode with
 * the test knob LIMEN_CLOCK, on the clock of the file it names, whose time only a test moves, so no load of the machine
 * passes a limit in a test and no test waits one out (T-31 (3), (4)); an in-process test hands a limit a manual clock
 * (test/manual-clock.ts). Calendar times, such as a record's stamps and a job's id, stay on `Date`. A clock that fails,
 * a file clock whose file no longer reads, ends each pending timer through its owner's `failed`, so the failure reaches
 * the owner's own failure path, named, and never Node's uncaught exceptions (T-01, R-264 Decision 3 (a)). A file
 * clock leaves a sign of each timer armed, so a test of several processes moves it only once the limit it means to pass
 * is armed (R-266).
 */
import { appendFileSync, type FSWatcher, mkdirSync, readFileSync, watch } from "node:fs";
import { basename, dirname, join } from "node:path";
import { checkValue, matching } from "./boundary.ts";
import { testKnob } from "./config.ts";
import { LimenError, SYSTEM_FAILED } from "./outcome.ts";
import { bestEffortSync, type SyncSideFailureSink } from "./side.ts";

/** A process's time and its timers. */
export type Clock = {
	/** The time, in epoch milliseconds. */
	readonly now: () => number;
	/**
	 * Runs `run` once the time passes `ms` from now, or `failed` with the clock's named failure once the clock fails
	 * before that, on a later turn and never inside this call; the function it returns cancels both. Each owner gives the
	 * failure its own way out, which ends what the timer bounds (R-264 Decision 3 (a)).
	 */
	readonly after: (ms: number, run: () => void, failed: (error: LimenError) => void) => () => void;
	/**
	 * Resolves once the time passes `ms` from now; rejects with the signal's reason once `signal` aborts, at once when
	 * it already has, and with the clock's failure once the clock fails.
	 */
	readonly sleep: (ms: number, signal?: AbortSignal) => Promise<void>;
};

/**
 * A clock of the time `now` and the timer `after`, whose sleep waits on that timer, as every clock's does, the manual
 * clock of the tests included (test/manual-clock.ts).
 */
export function clockOf(now: Clock["now"], after: Clock["after"]): Clock {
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
		const cancel = after(
			ms,
			() => {
				signal?.removeEventListener("abort", abort);
				resolve();
			},
			(error) => {
				signal?.removeEventListener("abort", abort);
				reject(error);
			},
		);
		signal?.addEventListener("abort", abort, { once: true });
		return promise;
	};
	return { now, after, sleep };
}

/** The machine's clock: the system's time and Node's timers, which never fail. */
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

/**
 * The failure of the clock of `file` that `error` is: a reading's BAD_DATA as it is, else the failure of its step
 * `step`, by default its folder's watch.
 */
function clockFailure(file: string, error: unknown, step = "the watch of its folder"): LimenError {
	if (error instanceof LimenError) {
		return error;
	}
	const why = error instanceof Error ? error.message : String(error);
	const message = `${file}: ${step} failed: ${why}`;
	return new LimenError({ class: "environment", code: SYSTEM_FAILED, message, next: null, cause: error });
}

/** The folder beside the clock file `file` where its processes leave the signs of the timers they arm (`signArmed`). */
export function armedFolder(file: string): string {
	return join(dirname(file), "armed");
}

/**
 * Leaves the sign that this process armed a timer of `ms` on the clock of `file`: the line `<ms>` in the file named by
 * its pid in `armedFolder(file)`, the cross-process form of the manual clock's `armed` (test/manual-clock.ts), as a
 * lock's waiter sign is of its `busy` pause (D-029). A test that starts a process sees there that the limit it means to
 * pass is armed, and only then moves the clock, which a frozen clock needs: a move before the arming would only push
 * the limit's deadline on (R-266).
 */
function signArmed(file: string, ms: number): void {
	const folder = armedFolder(file);
	mkdirSync(folder, { recursive: true });
	appendFileSync(join(folder, String(process.pid)), `${ms}\n`);
}

/** A timer of a file clock: its deadline on the file's time, what it runs, what it runs on a failure, and if it is armed. */
type FileTimer = {
	due: number;
	readonly run: () => void;
	readonly failed: (error: LimenError) => void;
	live: boolean;
};

/**
 * The clock of the file `file`, which a test rewrites whole (src/atomic-write.ts): its time is the number the file holds,
 * and a timer fires once that number reaches the timer's deadline, the due timers earliest first. It watches the file's
 * folder only while a timer is pending, so a process with none can exit. Each timer armed leaves its sign
 * (`signArmed`). A reading that fails, at an arming or at the folder's event, and a watch or a sign that fails end the
 * pending timers they concern through their `failed`: the step that can throw runs in T-01's one function for that
 * (src/side.ts), whose sink here hands the failure to the timers' owners.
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
	/** Ends each of `ending` that is still pending through its `failed` with `error`, once. */
	const fail = (ending: readonly FileTimer[], error: LimenError) => {
		const live = ending.filter((timer) => timer.live);
		for (const timer of live) {
			timer.live = false;
		}
		settle();
		for (const timer of live) {
			timer.failed(error);
		}
	};
	/** Where a reading at the folder's event puts its failure: every pending timer, whose time it was to read. */
	const pendingFail: SyncSideFailureSink = { add: ({ error }) => fail(timers, clockFailure(file, error)) };
	/** Fires each pending timer that the file's time reached, the earliest deadline first, once. */
	const fire = () => {
		const time = timers.length > 0 ? bestEffortSync(pendingFail, "clock", () => fileTime(file)) : undefined;
		if (time !== undefined) {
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
	/** Watches the file's folder unless it already does; a watch that fails later fails every pending timer. */
	const watching = () => {
		if (watcher === undefined) {
			const started = watch(dirname(file), (_event, changed) => {
				if (changed === null || changed === name) {
					fire();
				}
			});
			started.on("error", (cause) => fail(timers, clockFailure(file, cause)));
			watcher = started;
		}
	};
	const after = (ms: number, run: () => void, failed: (error: LimenError) => void) => {
		const timer: FileTimer = { due: Number.POSITIVE_INFINITY, run, failed, live: true };
		timers.push(timer);
		// A reading, a watch or a sign that fails here ends this timer on the next turn, so its owner holds the cancel first.
		const failing = (step?: string): SyncSideFailureSink => ({
			add: ({ error }) => queueMicrotask(() => fail([timer], clockFailure(file, error, step))),
		});
		const armed = bestEffortSync(failing(), "clock", () => {
			timer.due = fileTime(file) + ms;
			watching();
			return true;
		});
		// The sign comes once the timer reads the time and the watch runs, so a move the test makes after it fires it.
		if (armed) {
			bestEffortSync(failing("the sign of its arming"), "clock", () => signArmed(file, ms));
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

/** A bound of a wait on a clock (`boundOn`): whether it has passed, and its cancel for each way out of the wait. */
export type Bound = {
	/** Whether the clock passed the bound; the clock's failure, once it failed, is thrown instead. */
	readonly passed: () => boolean;
	readonly cancel: () => void;
};

/**
 * A bound of `ms` from now on `clock`, for a wait whose own steps poll what it waits for in real time and ask the bound
 * between them, as `heldWithin` does and a lock's wait does with its pauses (src/lock.ts). Its timer is armed here, so
 * the caller makes it inside the `try` whose `finally` cancels it; the clock's failure is thrown by `passed`, for the
 * caller's own way out (R-264 Decision 3).
 */
export function boundOn(clock: Clock, ms: number): Bound {
	const state: { passed: boolean; failure?: LimenError } = { passed: false };
	const cancel = clock.after(
		ms,
		() => {
			state.passed = true;
		},
		(error) => {
			state.failure = error;
		},
	);
	const passed = () => {
		if (state.failure !== undefined) {
			throw state.failure;
		}
		return state.passed;
	};
	return { passed, cancel };
}

/**
 * Whether `holds` gives true before `clock` passes `ms` from the call: it is read at once and again every `pollMs` of
 * real time, since what it reads, a process's end or a file another process writes, raises no event here (A-005,
 * A-099). The bound (`boundOn`) is armed inside the `try`, so every way out cancels it; the clock's failure is thrown,
 * for the caller's own way out (R-264 Decision 3).
 */
export async function heldWithin(
	clock: Clock,
	ms: number,
	pollMs: number,
	holds: () => boolean | Promise<boolean>,
): Promise<boolean> {
	let bound: Bound | undefined;
	try {
		bound = boundOn(clock, ms);
		for (;;) {
			if (await holds()) {
				return true;
			}
			if (bound.passed()) {
				return false;
			}
			await new Promise((resolve) => setTimeout(resolve, pollMs));
		}
	} finally {
		bound?.cancel();
	}
}
