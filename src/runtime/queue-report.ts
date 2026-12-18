// The report of `limen seat queue` (T-04): the start gate with the wait's two thresholds, the current reading, and every
// waiting job in start order. It reads the seat's queue and writes nothing: a dead or malformed entry stays where it is,
// and the seat sweep removes it (src/runtime/sweeping.ts). It reads through the queue's read half
// (src/runtime/queue-reading.ts), which holds no write of the queue, which the waiting wrappers own
// (src/runtime/start-queue.ts). Its settle and its waits are read at one time of the process's clock, the clock the
// wrappers write their queue times and the last start on (R-265).
import { type Clock, processClock } from "../clock.ts";
import { formatDuration } from "../job/job.ts";
import {
	GATE_FILE,
	gateOpen,
	ignoredText,
	queueEntries,
	readingText,
	readLoad,
	settleLeft,
	startGate,
} from "./queue-reading.ts";

/**
 * `limen seat queue`: the gate with the wait's thresholds after its settle (D-244 (13) (a)), the current reading, and
 * every waiting job in start order. The off gate's line names no threshold, since a detached job then starts at once
 * and no wait reaches one (R-190 Decision (3)). The settle and each wait are read at the time of `clock`.
 */
export async function queueReport(clock: Clock = processClock()): Promise<string> {
	const now = clock.now();
	const { gate, limits, ignored } = startGate();
	const lines: string[] = [];
	if (ignored.length > 0) {
		lines.push(`start gate: ignored ${ignoredText(ignored)}`);
	}
	if (gate) {
		const reading = await readLoad();
		const settling = await settleLeft(gate, now);
		const state = !gateOpen(reading, gate) ? "closed" : settling > 0 ? `settling ${formatDuration(settling)}` : "open";
		const wait = `diagnose after ${formatDuration(limits.diagnoseAfterMs)}, fail after ${formatDuration(limits.failAfterMs)}`;
		lines.push(`start gate ${state}: ${readingText(reading, gate)}; settle ${formatDuration(gate.settleMs)}; ${wait}`);
	} else {
		lines.push(`start gate off (${GATE_FILE} is "off"): detached jobs start at once`);
	}
	const entries = await queueEntries();
	if (entries.length === 0) {
		lines.push("queue empty");
	}
	entries.forEach((entry, index) => {
		const wait = formatDuration(now - entry.queuedAt);
		lines.push(`${index + 1}. ${entry.id} · priority ${entry.priority} · waiting ${wait} · ${entry.label}`);
		lines.push(`   ${entry.jobDir}`);
	});
	return lines.join("\n");
}
