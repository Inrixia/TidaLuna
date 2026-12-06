import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { webContents } from "../test/harness/electron";
import { profilePage } from "./pageProfile";

const PLUGIN = "blob:https://desktop.tidal.com/plugin";
const PROFILES: Record<string, unknown> = {
	"Profiler.stop": {
		profile: {
			nodes: [
				{ id: 1, callFrame: { url: "" }, children: [2] },
				{ id: 2, callFrame: { url: PLUGIN } },
			],
			samples: [2, 2],
			timeDeltas: [0, 4000],
		},
	},
	"HeapProfiler.getSamplingProfile": {
		profile: { head: { callFrame: { url: "" }, selfSize: 0, children: [{ callFrame: { url: PLUGIN }, selfSize: 2048, children: [] }] } },
	},
};

/** A page with a debugger that answers like Chromium and records every command it gets */
const fakePage = (url: string, attachedBefore = false, failOn?: string, silentOn?: string) => {
	const commands: string[] = [];
	let isAttached = attachedBefore;
	const inspector = {
		isAttached: () => isAttached,
		attach: vi.fn(() => (isAttached = true)),
		detach: vi.fn(() => (isAttached = false)),
		sendCommand: vi.fn(async (method: string) => {
			commands.push(method);
			if (method === failOn) throw new Error(`${method} failed`);
			if (method === silentOn) return new Promise(() => {});
			return PROFILES[method] ?? {};
		}),
	};
	return { getURL: () => url, debugger: inspector, commands };
};

beforeEach(() => {
	vi.useFakeTimers();
});
afterEach(() => {
	vi.useRealTimers();
	webContents.getAllWebContents.mockReset();
});

/** Runs a profile to its end, past the measuring time */
const profile = async (urls: string[], durationMs = 1000) => {
	const result = profilePage(urls, durationMs);
	await vi.advanceTimersByTimeAsync(durationMs);
	return result;
};

test("profiles TIDAL's page and attributes it to the asked scripts", async () => {
	const page = fakePage("https://desktop.tidal.com/home");
	webContents.getAllWebContents.mockReturnValue([fakePage("https://example.com"), page]);

	expect(await profile([PLUGIN], 2000)).toEqual({ durationMs: 2000, scripts: { [PLUGIN]: { cpuMs: 4, bytes: 2048 } } });
	expect(page.commands.slice(0, 5)).toEqual([
		"Profiler.enable",
		"HeapProfiler.enable",
		"Profiler.setSamplingInterval",
		"HeapProfiler.startSampling",
		"Profiler.start",
	]);
	expect(page.debugger.detach).toHaveBeenCalledOnce();
});

test("measures for the asked time before stopping", async () => {
	const page = fakePage("https://desktop.tidal.com/");
	webContents.getAllWebContents.mockReturnValue([page]);

	const result = profilePage([PLUGIN], 3000);
	await vi.advanceTimersByTimeAsync(2999);
	expect(page.commands).not.toContain("Profiler.stop");
	await vi.advanceTimersByTimeAsync(1);
	await result;
	expect(page.commands).toContain("Profiler.stop");
});

test("refuses, without a command, while another owner uses the page's debugger, so its own profile isn't stopped", async () => {
	const page = fakePage("https://desktop.tidal.com/", true);
	webContents.getAllWebContents.mockReturnValue([page]);

	await expect(profilePage([PLUGIN], 1000)).rejects.toThrow("something else is using the page's debugger");
	expect(page.commands).toEqual([]);
	expect(page.debugger.detach).not.toHaveBeenCalled();

	// And refusing doesn't leave the profile marked as running
	webContents.getAllWebContents.mockReturnValue([fakePage("https://desktop.tidal.com/")]);
	await expect(profile([PLUGIN])).resolves.toBeDefined();
});

test("stops sampling and detaches when a command fails, and the next profile can run", async () => {
	const failing = fakePage("https://desktop.tidal.com/", false, "Profiler.stop");
	webContents.getAllWebContents.mockReturnValue([failing]);

	const result = profilePage([PLUGIN], 1000);
	const rejection = expect(result).rejects.toThrow("Profiler.stop failed");
	await vi.advanceTimersByTimeAsync(1000);
	await rejection;
	expect(failing.commands.slice(-3)).toEqual(["HeapProfiler.stopSampling", "HeapProfiler.disable", "Profiler.disable"]);
	expect(failing.debugger.detach).toHaveBeenCalledOnce();

	webContents.getAllWebContents.mockReturnValue([fakePage("https://desktop.tidal.com/")]);
	await expect(profile([PLUGIN])).resolves.toBeDefined();
});

test("a heap profile that never answers leaves memory unknown, keeps the CPU time, and doesn't hold the next profile", async () => {
	const silent = fakePage("https://desktop.tidal.com/", false, undefined, "HeapProfiler.getSamplingProfile");
	webContents.getAllWebContents.mockReturnValue([silent]);

	const result = profilePage([PLUGIN], 1000);
	await vi.advanceTimersByTimeAsync(1000 + 10_000);
	expect(await result).toEqual({ durationMs: 1000, scripts: { [PLUGIN]: { cpuMs: 4, bytes: undefined } } });
	expect(silent.debugger.detach).toHaveBeenCalledOnce();

	webContents.getAllWebContents.mockReturnValue([fakePage("https://desktop.tidal.com/")]);
	await expect(profile([PLUGIN])).resolves.toBeDefined();
});

test("a command other than the heap read that never answers fails the profile instead of holding it", async () => {
	webContents.getAllWebContents.mockReturnValue([fakePage("https://desktop.tidal.com/", false, undefined, "Profiler.stop")]);

	const result = profilePage([PLUGIN], 1000);
	const rejection = expect(result).rejects.toThrow("Profiler.stop got no answer in 10000 ms");
	await vi.advanceTimersByTimeAsync(1000 + 10_000);
	await rejection;
});

test("refuses a second profile while one runs", async () => {
	webContents.getAllWebContents.mockReturnValue([fakePage("https://desktop.tidal.com/")]);

	const first = profilePage([PLUGIN], 1000);
	await expect(profilePage([PLUGIN], 1000)).rejects.toThrow("a profile is already running");
	await vi.advanceTimersByTimeAsync(1000);
	await first;
});

test("throws when TIDAL's page is not open", async () => {
	webContents.getAllWebContents.mockReturnValue([fakePage(""), fakePage("https://example.com")]);
	await expect(profilePage([PLUGIN], 1000)).rejects.toThrow("TIDAL's page is not open");
});

test.for([
	["urls that aren't a list", "nope", 1000, "scriptUrls must be an array of strings"],
	["a url that isn't a string", [1], 1000, "scriptUrls must be an array of strings"],
	["a duration too short", [PLUGIN], 999, "durationMs must be between 1000 and 30000"],
	["a duration too long", [PLUGIN], 30_001, "durationMs must be between 1000 and 30000"],
	["a duration that isn't a number", [PLUGIN], "5000", "durationMs must be between 1000 and 30000"],
] as const)("refuses %s from the page", async ([, urls, durationMs, message]) => {
	webContents.getAllWebContents.mockReturnValue([fakePage("https://desktop.tidal.com/")]);
	// @ts-expect-error The page calls over IPC, so it can send anything
	await expect(profilePage(urls, durationMs)).rejects.toThrow(message);
});
