// src/runtime/coordinator-registration.ts: the one read of a project's registered coordinator, which gives the live
// registration and nothing for a gone one, none or a damaged one's typed error (A-033).
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { LimenError } from "../../src/outcome.ts";
import { platform } from "../../src/platform/platform.ts";
import { liveRegistration, registrationFile } from "../../src/runtime/coordinator-registration.ts";
import { OTHER_BOOT } from "../plant.ts";

/** A pid above every Linux pid_max, so no process ever has it. */
const GONE_PID = 999_999_999;
const STARTED_AT = "2026-12-02T01:00:00.000Z";

/** A project folder in the OS temporary folder, removed after `t`. */
async function project(t: TestContext): Promise<string> {
	const root = await mkdtemp(join(tmpdir(), "limen-registration-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	return root;
}

/** Writes `record` as the registration of the project at `root`. */
async function register(root: string, record: Readonly<Record<string, unknown>>): Promise<void> {
	await mkdir(join(root, ".limen"), { recursive: true });
	await writeFile(registrationFile(root), `${JSON.stringify(record)}\n`);
}

/** This process as a registration names it: its pid, its start time in clock ticks and, when known, its boot. */
async function ownProcess(): Promise<{ readonly pid: number; readonly born: string; readonly bootId?: string }> {
	const own = await platform.processInfo(process.pid);
	assert.equal(own.kind, "present");
	const bootId = platform.bootId();
	return {
		pid: process.pid,
		born: own.kind === "present" ? own.process.born : "",
		...(bootId === undefined ? {} : { bootId }),
	};
}

test("the read gives the registration whose process lives, with every field it holds", async (t) => {
	const root = await project(t);
	const record = { root, ...(await ownProcess()), startedAt: STARTED_AT, pane: "pane-7" };
	await register(root, record);
	assert.deepEqual(await liveRegistration(root), record);
});

test("the read gives nothing for a registration whose pid no process has", async (t) => {
	const root = await project(t);
	await register(root, { root, pid: GONE_PID, born: "1", startedAt: STARTED_AT });
	assert.equal(await liveRegistration(root), undefined);
});

// A-017: a reboot ends the coordinator, so a pid and start time that match a live process of this boot do not count.
test("the read gives nothing for a registration written on another boot", async (t) => {
	const root = await project(t);
	await register(root, { root, ...(await ownProcess()), bootId: OTHER_BOOT, startedAt: STARTED_AT });
	assert.equal(await liveRegistration(root), undefined);
});

test("the read gives nothing for a project with no registration", async (t) => {
	assert.equal(await liveRegistration(await project(t)), undefined);
});

// T-01: a damaged registration is no registration Limen wrote, so the read names it instead of guessing.
test("BAD_DATA: the read of a registration that is no registration throws its typed error, naming the file and the field", async (t) => {
	const root = await project(t);
	await register(root, { root, pid: process.pid, startedAt: "yesterday" });
	await assert.rejects(
		liveRegistration(root),
		(error) =>
			error instanceof LimenError &&
			error.code === "BAD_DATA" &&
			error.message.startsWith(`${registrationFile(root)}: startedAt: expected`),
	);
});
