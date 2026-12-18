// src/clock.ts: the file clock a test moves, its timers, its sleep and its watch, and the clock a process runs on.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { atomicWrite } from "../src/atomic-write.ts";
import { fileClock, processClock, systemClock } from "../src/clock.ts";
import { LimenError } from "../src/outcome.ts";
import { withEnvironment } from "./environment.ts";

/** A clock file that holds `ms`, in a folder of its own in the OS temporary folder, removed after the test `t`. */
async function clockFile(t: TestContext, ms: number): Promise<string> {
	const folder = await mkdtemp(join(tmpdir(), "limen-clock-"));
	t.after(() => rm(folder, { recursive: true, force: true }));
	const file = join(folder, "now");
	await moveTo(file, ms);
	return file;
}

/** Sets the clock file `file` to `ms`, rewritten whole, as a test project's clock is (test/test-project.ts). */
function moveTo(file: string, ms: number): Promise<void> {
	return atomicWrite(file, `${ms}\n`);
}

test("a file clock's time is the number its file holds, not the machine's", async (t) => {
	const file = await clockFile(t, 1_000);
	const clock = fileClock(file);
	const before = clock.now();
	await moveTo(file, 1_250);
	assert.deepEqual([before, clock.now()], [1_000, 1_250]);
});

// T-31 (3): a timer fires on the file's number alone, so the 100 ms timer sees the file at 1150 and the others wait for
// 1300, which they meet earliest deadline first, though they were armed in the other order.
test("a file clock fires a timer once its file's number reaches the timer's deadline, the due timers earliest first", async (t) => {
	const file = await clockFile(t, 1_000);
	const clock = fileClock(file);
	const fired: string[] = [];
	const first = Promise.withResolvers<void>();
	const last = Promise.withResolvers<void>();
	const firing = (name: string, then?: () => void) => () => {
		fired.push(`${name} at ${clock.now()}`);
		then?.();
	};
	clock.after(300, firing("300", last.resolve));
	clock.after(200, firing("200"));
	clock.after(100, firing("100", first.resolve));
	const cancel = clock.after(500, firing("500"));
	await moveTo(file, 1_150);
	await first.promise;
	await moveTo(file, 1_300);
	await last.promise;
	cancel();
	assert.deepEqual(fired, ["100 at 1150", "200 at 1300", "300 at 1300"]);
});

// The cancelled timer is due before the kept one, so it would fire first in the same reading of the file.
test("a cancelled timer of a file clock does not fire when its file passes the deadline", async (t) => {
	const file = await clockFile(t, 1_000);
	const clock = fileClock(file);
	const fired: string[] = [];
	const kept = Promise.withResolvers<void>();
	const cancel = clock.after(100, () => fired.push("cancelled"));
	clock.after(200, () => {
		fired.push("kept");
		kept.resolve();
	});
	cancel();
	await moveTo(file, 1_200);
	await kept.promise;
	assert.deepEqual(fired, ["kept"]);
});

test("a file clock's sleep ends once its file passes the time slept, and not at an earlier number", async (t) => {
	const file = await clockFile(t, 1_000);
	const clock = fileClock(file);
	let woke = false;
	const slept = clock.sleep(200).then(() => {
		woke = true;
	});
	const earlier = Promise.withResolvers<boolean>();
	clock.after(100, () => earlier.resolve(woke));
	await moveTo(file, 1_100);
	const wokeEarlier = await earlier.promise;
	await moveTo(file, 1_200);
	await slept;
	assert.deepEqual([wokeEarlier, woke], [false, true]);
});

test("an abort ends a file clock's sleep at once with the signal's reason, and a signal aborted before ends it unstarted", async (t) => {
	const file = await clockFile(t, 1_000);
	const clock = fileClock(file);
	const controller = new AbortController();
	const slept = clock.sleep(100, controller.signal);
	controller.abort(new Error("stopped"));
	await assert.rejects(slept, { message: "stopped" });
	await assert.rejects(clock.sleep(100, controller.signal), { message: "stopped" });
});

/**
 * A Node process that arms a timer of 100 ms on the file clock of `file`, cancels it when `step` is "cancel", writes
 * "armed" and "fired" on stdout as they happen, and has nothing else to keep it alive; its output, once it holds
 * "armed", and its end, which the test `t` bounds.
 */
async function clockProcess(t: TestContext, file: string, step: "cancel" | "fire") {
	const code = [
		"const [module, file, step] = process.argv.slice(1);",
		"const { fileClock } = await import(module);",
		"const cancel = fileClock(file).after(100, () => process.stdout.write('fired\\n'));",
		"if (step === 'cancel') { cancel(); }",
		"process.stdout.write('armed\\n');",
	].join("\n");
	const module = new URL("../src/clock.ts", import.meta.url).href;
	const child = spawn(process.execPath, ["--input-type=module", "-e", code, module, file, step], {
		stdio: ["ignore", "pipe", "inherit"],
	});
	t.after(() => child.kill("SIGKILL"));
	let output = "";
	const armed = Promise.withResolvers<void>();
	child.stdout.on("data", (chunk) => {
		output += chunk;
		if (output.includes("armed\n")) {
			armed.resolve();
		}
	});
	const exit = once(child, "exit", { signal: t.signal });
	// A process that ended before it armed its timer leaves its output without "armed", which the test then shows.
	await Promise.race([armed.promise, exit]);
	return { output: () => output, exit };
}

// The watch of the clock's folder holds the process open only while a timer is pending (R-258 Risk), so a process
// whose watch outlived its last timer would never exit and the test would end at its timeout.
test("a process whose file clock's one timer was cancelled exits by itself", async (t) => {
	const file = await clockFile(t, 1_000);
	const run = await clockProcess(t, file, "cancel");
	const [code] = await run.exit;
	assert.deepEqual([code, run.output()], [0, "armed\n"]);
});

test("a process whose file clock's one timer fired exits by itself", async (t) => {
	const file = await clockFile(t, 1_000);
	const run = await clockProcess(t, file, "fire");
	await moveTo(file, 1_100);
	const [code] = await run.exit;
	assert.deepEqual([code, run.output()], [0, "armed\nfired\n"]);
});

// T-01: a test's clock that does not read is a named failure, never the machine's clock in its place.
test("BAD_DATA: a file clock whose file holds no whole number, or is missing, fails naming the file", async (t) => {
	const file = await clockFile(t, 1_000);
	await writeFile(file, "soon\n");
	const missing = join(dirname(file), "missing");
	assert.throws(() => fileClock(file).now(), {
		class: "environment",
		code: "BAD_DATA",
		message: `${file}: expected a whole number of epoch milliseconds, got "soon\\n"`,
	});
	assert.throws(
		() => fileClock(missing).after(100, () => {}),
		(error: unknown) =>
			error instanceof LimenError &&
			error.class === "environment" &&
			error.code === "BAD_DATA" &&
			error.message.startsWith(`${missing}: `),
	);
});

// T-03: the knob is read in test mode alone (src/config.ts), so on the seat, where no process is in test mode, a
// process whose environment holds it still runs on the machine's clock.
test("T-03: a process whose environment names a clock file runs on the machine's clock outside test mode, and on that file in test mode", async (t) => {
	const file = await clockFile(t, 1_000);
	withEnvironment(t, { LIMEN_CLOCK: file });
	const outside = [undefined, "", "0", "true"].map((mode) => {
		if (mode === undefined) {
			delete process.env.LIMEN_TEST_MODE;
		} else {
			process.env.LIMEN_TEST_MODE = mode;
		}
		return processClock() === systemClock;
	});
	process.env.LIMEN_TEST_MODE = "1";
	assert.deepEqual([outside, processClock().now()], [[true, true, true, true], 1_000]);
});

test("a process in test mode whose environment names no clock file runs on the machine's clock", (t) => {
	withEnvironment(t, { LIMEN_CLOCK: "" });
	delete process.env.LIMEN_CLOCK;
	assert.equal(processClock(), systemClock);
});
