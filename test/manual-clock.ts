// A clock whose time moves only when the test moves it, for the in-process tests of a limit that takes a Clock
// (src/clock.ts), so no test waits a real limit (T-31 (4)), and whose `fail` fails its pending timers as a clock that
// stops reading does, so a test reaches the failure path of a timer's owner (R-264 Decision 3 (a)). Its sleep is the
// one every clock of src/clock.ts builds on its timer (`clockOf`, R-264 Decision 3 (c)).
import { type Clock, clockOf } from "../src/clock.ts";
import { LimenError } from "../src/outcome.ts";

/** The message of the failure that `fail` hands the pending timers unless the test gives its own. */
const STOPPED = "the tests' manual clock stopped";

/** A timer of the manual clock: when it is due, what it runs and what it runs on a failure, and whether it is armed. */
type ManualTimer = {
	readonly due: number;
	readonly run: () => void;
	readonly failed: (error: LimenError) => void;
	live: boolean;
};

/**
 * A manual clock that starts at `start` epoch milliseconds: `clock` to hand to the code under test, `armed` to wait
 * until that code armed a timer, `pending` for the deadlines of the timers still armed, `advance` to move the time,
 * and `fail` to fail the timers still armed, which gives the failure it handed them.
 */
export function manualClock(start = 0) {
	let time = start;
	const timers: ManualTimer[] = [];
	const waiting: (() => void)[] = [];
	const after = (ms: number, run: () => void, failed: (error: LimenError) => void) => {
		const timer = { due: time + ms, run, failed, live: true };
		timers.push(timer);
		for (const waiter of waiting.splice(0)) {
			waiter();
		}
		return () => {
			timer.live = false;
		};
	};
	const clock: Clock = clockOf(() => time, after);
	/** Resolves once a timer is armed and not cancelled: at once when there is one. */
	const armed = (): Promise<void> =>
		timers.some((timer) => timer.live) ? Promise.resolve() : new Promise((resolve) => waiting.push(resolve));
	/** The deadlines of the timers armed and neither fired nor cancelled, earliest first. */
	const pending = (): number[] =>
		timers
			.filter((timer) => timer.live)
			.map((timer) => timer.due)
			.sort((a, b) => a - b);
	/** Moves the time on by `ms` and fires each live timer that is due by then, once, the earliest deadline first. */
	const advance = (ms: number) => {
		time += ms;
		const due = timers.filter((timer) => timer.live && timer.due <= time).sort((a, b) => a.due - b.due);
		for (const timer of due) {
			if (timer.live) {
				timer.live = false;
				timer.run();
			}
		}
	};
	/**
	 * Ends each live timer through its owner's `failed` with `error`, once, as a file clock that stops reading does, and
	 * gives `error`: by default the BAD_DATA of a clock file that no longer holds a number (src/clock.ts).
	 */
	const fail = (error = new LimenError({ class: "environment", code: "BAD_DATA", message: STOPPED, next: null })) => {
		const live = timers.filter((timer) => timer.live);
		for (const timer of live) {
			timer.live = false;
		}
		for (const timer of live) {
			timer.failed(error);
		}
		return error;
	};
	return { clock, armed, pending, advance, fail };
}
