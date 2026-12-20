// The environment and the working directory of the test process for one test, for the tests of modules that read them
// in-process, and the order in which a test's teardown undoes what its helpers made.
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TestContext } from "node:test";

/**
 * Sets `values` in this process's environment for the test `t`, in test mode (`LIMEN_TEST_MODE=1`, src/config.ts), so
 * a test knob among them is read; a test that gives the marker in `values` sets its own. After the test, each name gets
 * back the value it held before, or is deleted when it held none, so a test leaves the environment as it found it.
 */
export function withEnvironment(t: TestContext, values: Readonly<Record<string, string>>): void {
	const set = { LIMEN_TEST_MODE: "1", ...values };
	const earlier = Object.fromEntries(Object.keys(set).map((name) => [name, process.env[name]]));
	Object.assign(process.env, set);
	t.after(() => {
		for (const [name, value] of Object.entries(earlier)) {
			if (value === undefined) {
				delete process.env[name];
			} else {
				process.env[name] = value;
			}
		}
	});
}

/**
 * Makes a clock file that does not exist, below `folder`, this process's clock for the test `t` (LIMEN_CLOCK, in test
 * mode, src/clock.ts), so a wait that the code under test would arm there, a lock's wait on a live owner among them,
 * fails at once with the clock's BAD_DATA, where on a clock that runs it would hold the test for its bound (R-266, the
 * guard that a lock's bound cut short gave before). The code must arm no other timer, which would fail as well.
 */
export function withoutClock(t: TestContext, folder: string): void {
	withEnvironment(t, { LIMEN_CLOCK: join(folder, "no-clock", "now") });
}

/** The steps of each test's teardown, in the order `teardown` added them. */
const teardowns = new WeakMap<Pick<TestContext, "after">, (() => unknown)[]>();

/**
 * Adds `step` to the teardown of the test `t`, which runs as one `after` hook of the test: its steps run last added
 * first, so a step added later runs while what an earlier step made still stands, a hook session's shutdown before the
 * removal of the project folder its watcher writes in (A-122). Node runs a test's own `after` hooks in the order they
 * were added and skips the rest once one throws. Each step runs also when a step before it threw, so a removal that
 * fails leaves no session running, and the test then fails with that error, or with an AggregateError of every error
 * when several steps threw. An `after` hook the test adds after its first step runs after the whole teardown.
 */
export function teardown(t: Pick<TestContext, "after">, step: () => unknown): void {
	const steps = teardowns.get(t);
	if (steps !== undefined) {
		steps.push(step);
		return;
	}
	const added = [step];
	teardowns.set(t, added);
	t.after(async () => {
		const errors: unknown[] = [];
		for (const next of added.toReversed()) {
			try {
				await next();
			} catch (error) {
				errors.push(error);
			}
		}
		if (errors.length > 1) {
			throw new AggregateError(errors, `${errors.length} steps of the test's teardown failed`);
		}
		if (errors.length === 1) {
			throw errors[0];
		}
	});
}

/**
 * A new project in the OS temporary folder (a folder that holds `.agents/limen`), made this process's working
 * directory for the test `t`, and its root. Code that finds its project from the working directory, as a hook's refusal
 * outside a job does (src/runtime/pi-api.ts), then writes there, never into the checkout the tests run from, which is a
 * project too (R-102 review round 1, finding 1). After the test the earlier working directory is back and the folder
 * is removed, a step of the test's teardown, so a step the test adds to it later, a hook session's shutdown among
 * them, runs before the removal (`teardown`, A-122).
 */
export async function inTemporaryProject(t: TestContext, prefix: string): Promise<string> {
	const root = await mkdtemp(join(tmpdir(), prefix));
	const earlier = process.cwd();
	teardown(t, async () => {
		process.chdir(earlier);
		await rm(root, { recursive: true, force: true });
	});
	await mkdir(join(root, ".agents", "limen"), { recursive: true });
	process.chdir(root);
	return root;
}
