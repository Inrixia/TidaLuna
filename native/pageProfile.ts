import { webContents } from "electron";

import { attributeProfile, type CpuProfile, type HeapProfileNode, type ScriptLoad } from "./core/profileAttribution";
import { tidalMainHosts } from "./tidalHosts";

export type PageProfile = { durationMs: number; scripts: Record<string, ScriptLoad> };

const MIN_DURATION_MS = 1000;
const MAX_DURATION_MS = 30_000;
// A sample every millisecond and an allocation sample every 32 KiB: precise enough to rank plugins, light enough to keep playing
const CPU_SAMPLE_INTERVAL_US = 1000;
const HEAP_SAMPLE_INTERVAL_BYTES = 32 * 1024;
// In a test instance, reading the heap profile sometimes never answered on this session while another session still could
// (4 of 7 cold starts, cause not found; the CPU profile always answered): no command may hold the profile forever
const COMMAND_TIMEOUT_MS = 10_000;

const isTidalPage = (url: string) => URL.canParse(url) && tidalMainHosts.has(new URL(url).hostname);

let isProfiling = false;

/**
 * Profiles TIDAL's page for `durationMs` and returns, for each of `scriptUrls` (plugin module urls), the CPU time it used
 * and the bytes it allocated in that time that are still alive. Main-process (native) code isn't measured. The memory is
 * left undefined when the heap profile didn't answer: the CPU time stands on its own.
 *
 * @throws when the arguments are invalid, TIDAL's page isn't open, or another profile is running
 */
export const profilePage = async (scriptUrls: string[], durationMs: number): Promise<PageProfile> => {
	// The page calls this over IPC, so nothing about the arguments is known yet
	const hasUrls = Array.isArray(scriptUrls) && scriptUrls.every((url) => typeof url === "string");
	if (!hasUrls) throw new Error("profilePage: scriptUrls must be an array of strings");
	const hasDuration = Number.isFinite(durationMs) && durationMs >= MIN_DURATION_MS && durationMs <= MAX_DURATION_MS;
	if (!hasDuration) throw new Error(`profilePage: durationMs must be between ${MIN_DURATION_MS} and ${MAX_DURATION_MS}, got ${durationMs}`);

	const page = webContents.getAllWebContents().find((contents) => isTidalPage(contents.getURL()));
	if (page === undefined) throw new Error("profilePage: TIDAL's page is not open");
	if (isProfiling) throw new Error("profilePage: a profile is already running");
	const inspector = page.debugger;
	// Its owner may be in the middle of its own profile (the Optimizer plugin profiles this way): sharing the session would stop it
	if (inspector.isAttached()) throw new Error("profilePage: something else is using the page's debugger, try again in a moment");

	isProfiling = true;
	const send = async (method: string, params?: object) => {
		let timer: NodeJS.Timeout | undefined;
		const timeout = new Promise<never>((_, reject) => {
			timer = setTimeout(() => reject(new Error(`profilePage: ${method} got no answer in ${COMMAND_TIMEOUT_MS} ms`)), COMMAND_TIMEOUT_MS);
		});
		try {
			return await Promise.race([inspector.sendCommand(method, params), timeout]);
		} finally {
			clearTimeout(timer);
		}
	};
	inspector.attach("1.3");
	try {
		await send("Profiler.enable");
		await send("HeapProfiler.enable");
		await send("Profiler.setSamplingInterval", { interval: CPU_SAMPLE_INTERVAL_US });
		await send("HeapProfiler.startSampling", { samplingInterval: HEAP_SAMPLE_INTERVAL_BYTES });
		await send("Profiler.start");
		await new Promise((resolve) => setTimeout(resolve, durationMs));

		const { profile: cpu }: { profile: CpuProfile } = await send("Profiler.stop");
		const heap: { profile: { head: HeapProfileNode } } | undefined = await send("HeapProfiler.getSamplingProfile").catch(() => undefined);
		return { durationMs, scripts: attributeProfile(scriptUrls, cpu, heap?.profile.head) };
	} finally {
		// Cleanup must not hide the error that ended the profile, and each step may fail on its own after one
		await send("HeapProfiler.stopSampling").catch(() => undefined);
		await send("HeapProfiler.disable").catch(() => undefined);
		await send("Profiler.disable").catch(() => undefined);
		// Detaching also drops a command that never answered
		inspector.detach();
		isProfiling = false;
	}
};
