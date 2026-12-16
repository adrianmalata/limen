// src/side.ts: T-01's one best-effort function, which keeps a side channel's failure in its sink and writes nothing.
import assert from "node:assert/strict";
import test from "node:test";
import type { SideFailure } from "../src/job/record.ts";
import { bestEffort, bestEffortSync, listSink, type SideError } from "../src/side.ts";

// T-01: a side channel may keep the work going only through bestEffort, which hands its failure to the sink.
test("T-01: bestEffort of a work that fails adds one failure to its sink, its channel and what it threw, and returns undefined", async () => {
	const added: SideError[] = [];
	const thrown = new Error("EISDIR: illegal operation on a directory, open 'log'");
	const value = await bestEffort(
		{
			add: (failure) => {
				added.push(failure);
			},
		},
		"log",
		() => Promise.reject(thrown),
	);
	assert.deepEqual([value, added], [undefined, [{ channel: "log", error: thrown }]]);
});

test("bestEffort of a work that succeeds returns its value and adds nothing to its sink", async () => {
	const added: SideError[] = [];
	const sink = {
		add: (failure: SideError) => {
			added.push(failure);
		},
	};
	const value = await bestEffort(sink, "commit count", async () => ["abc"]);
	assert.deepEqual([value, added], [["abc"], []]);
});

// R-234 Decision 1: a sink that writes has no handler of its own, so a failed write of it is the caller's failure.
test("bestEffort awaits a sink whose add writes, and rejects with the error of that write", async () => {
	const written = new Error("EACCES: permission denied, open 'record.json'");
	const sink = { add: () => Promise.reject(written) };
	await assert.rejects(
		bestEffort(sink, "result", () => Promise.reject(new Error("EISDIR: illegal operation on a directory"))),
		(error: unknown) => error === written,
	);
});

// R-234 Decision 3: a side channel of synchronous code, such as a hook's step whose value its caller takes at once,
// keeps the work going through bestEffortSync, whose sink keeps the failure until an asynchronous step writes it.
test("T-01: bestEffortSync of a work that throws adds one failure to its sink, its channel and what it threw, and returns undefined", () => {
	const added: SideError[] = [];
	const thrown = new Error("EACCES: permission denied, open 'result'");
	const value = bestEffortSync({ add: (failure) => added.push(failure) }, "job files", () => {
		throw thrown;
	});
	assert.deepEqual([value, added], [undefined, [{ channel: "job files", error: thrown }]]);
});

test("bestEffortSync of a work that succeeds returns its value and adds nothing to its sink", () => {
	const added: SideError[] = [];
	const value = bestEffortSync({ add: (failure) => added.push(failure) }, "the status line", () => "nothing");
	assert.deepEqual([value, added], ["nothing", []]);
});

// T-01: a job's end writes the failures it kept in the record's `sideFailures`, whose entries hold a text, not an error.
test("listSink keeps each failure in its list as the record holds it: its channel, the message of what was thrown, and when", () => {
	const list: SideFailure[] = [];
	const sink = listSink(list);
	const before = Date.now();
	sink.add({ channel: "commit count", error: new Error("git log failed") });
	sink.add({ channel: "deadline steer", error: "no number left" });
	const after = Date.now();
	assert.deepEqual(
		list.map(({ channel, message, at }) => [channel, message, Date.parse(at) >= before && Date.parse(at) <= after]),
		[
			["commit count", "git log failed", true],
			["deadline steer", "no number left", true],
		],
	);
});
