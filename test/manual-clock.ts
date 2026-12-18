// A clock whose time moves only when the test moves it, for the in-process tests of a limit that takes a Clock
// (src/clock.ts), so no test waits a real limit (T-31 (4)). It imports only the type, so a test that uses it loads at a
// commit before src/clock.ts and fails there on its own mechanism.
import type { Clock } from "../src/clock.ts";

/** A timer of the manual clock: when it is due, what it runs, and whether it is still armed. */
type ManualTimer = { readonly due: number; readonly run: () => void; live: boolean };

/**
 * A manual clock that starts at `start` epoch milliseconds: `clock` to hand to the code under test, `armed` to wait
 * until that code armed a timer, `pending` for the deadlines of the timers still armed, and `advance` to move the time.
 */
export function manualClock(start = 0) {
	let time = start;
	const timers: ManualTimer[] = [];
	const waiting: (() => void)[] = [];
	const after = (ms: number, run: () => void) => {
		const timer = { due: time + ms, run, live: true };
		timers.push(timer);
		for (const waiter of waiting.splice(0)) {
			waiter();
		}
		return () => {
			timer.live = false;
		};
	};
	const clock: Clock = { now: () => time, after, sleep: (ms, signal) => sleptOn(after, ms, signal) };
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
	return { clock, armed, pending, advance };
}

/** A sleep on the timer `after`, as src/clock.ts gives every clock one: done once it fires, rejected by an abort. */
function sleptOn(after: Clock["after"], ms: number, signal: AbortSignal | undefined): Promise<void> {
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
}
