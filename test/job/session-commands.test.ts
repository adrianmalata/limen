// src/job/session-commands.ts: the splitter `limen stats` reads a coordinator's bash calls with, and the test of a limen
// call, on literal commands.
import assert from "node:assert/strict";
import test from "node:test";
import { runsLimen, simpleCommands } from "../../src/job/session-commands.ts";

test("simpleCommands splits a shell call at &&, ; and a pipe into its simple commands, in order", () => {
	assert.deepEqual(["cd . && npm test -- x", "false && npm test; true", "npm test | cat"].map(simpleCommands), [
		["cd .", "npm test -- x"],
		["false", "npm test", "true"],
		["npm test", "cat"],
	]);
});

test("simpleCommands drops a leading ! and the assignments and wrappers before a command", () => {
	assert.deepEqual(["! PATH=/x npm test", "cd . && CI=1 timeout 60 npm test"].map(simpleCommands), [
		["npm test"],
		["cd .", "npm test"],
	]);
});

test("simpleCommands keeps quoted text whole, a separator in quotes included, so a quoted command is no command", () => {
	assert.deepEqual(["printf '%s\\n' 'npm test'", "echo 'a; b' && ls"].map(simpleCommands), [
		["printf '%s\\n' 'npm test'"],
		["echo 'a; b'", "ls"],
	]);
});

test("simpleCommands gives each part of an if at its separators, the keyword with it", () => {
	assert.deepEqual(simpleCommands("if true; then exit 0; fi; npm test"), ["if true", "then exit 0", "fi", "npm test"]);
});

// R-139 (R-121 Open point 3): bash ends a here-string's word on its line, so the reader reads the next line as commands,
// and the mistake guard bounds a loop there (D-153).
test("simpleCommands reads a here-string as no heredoc: its word stays on its line, and the next line is commands", () => {
	assert.deepEqual(
		["limen status <<<EOF\nwhile true; do sleep 20; done", "cat <<<word\nlimen land f1"].map(simpleCommands),
		[
			["limen status <<<EOF", "while true", "do sleep 20", "done"],
			["cat <<<word", "limen land f1"],
		],
	);
});

test("simpleCommands reads a heredoc after a here-string on the same line up to its terminator, its body no command", () => {
	assert.deepEqual(simpleCommands("cat <<<x && cat <<EOF\nsleep 300\nEOF"), ["cat <<<x", "cat"]);
});

// R-121 Decision 1: one module decides what a limen call is (T-25 (1)), for the communication hook and the mistake guard.
test("runsLimen holds for a simple command whose first word is limen or a path ending in /limen, and for no other", () => {
	const calls = ["limen land f1", "/x/limen status", "limen-x", "echo limen", "xlimen"];
	assert.deepEqual(calls.map(runsLimen), [true, true, false, false, false]);
});
