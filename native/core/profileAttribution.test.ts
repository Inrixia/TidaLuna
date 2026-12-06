import { expect, test } from "vitest";

import { attributeProfile, type CpuProfile, type HeapProfileNode } from "./profileAttribution";

const PLUGIN = "blob:https://desktop.tidal.com/plugin";
const OTHER_PLUGIN = "blob:https://desktop.tidal.com/other";
const TIDAL = "luna-module://desktop.tidal.com/assets/index.js";

/** root -> TIDAL -> PLUGIN -> TIDAL (the plugin calling back into TIDAL), and root -> OTHER_PLUGIN */
const cpu: CpuProfile = {
	nodes: [
		{ id: 1, callFrame: { url: "" }, children: [2, 5] },
		{ id: 2, callFrame: { url: TIDAL }, children: [3] },
		{ id: 3, callFrame: { url: PLUGIN }, children: [4] },
		{ id: 4, callFrame: { url: TIDAL } },
		{ id: 5, callFrame: { url: OTHER_PLUGIN } },
	],
	samples: [2, 3, 4, 5, 1],
	timeDeltas: [0, 1000, 2000, 3000, 4000],
};

const heap = (children: HeapProfileNode[]): HeapProfileNode => ({ callFrame: { url: "" }, selfSize: 0, children });
const frame = (url: string, selfSize: number, children: HeapProfileNode[] = []): HeapProfileNode => ({ callFrame: { url }, selfSize, children });

test("a sample lasts until the next one and counts for the innermost plugin frame on its stack", () => {
	const loads = attributeProfile([PLUGIN, OTHER_PLUGIN], cpu, heap([]));

	// Sample 1 (node 3) lasts 2 ms and sample 2 (node 4, TIDAL called by the plugin) 3 ms: both are the plugin's
	expect(loads[PLUGIN].cpuMs).toBe(5);
	expect(loads[OTHER_PLUGIN].cpuMs).toBe(4);
});

test("time in TIDAL's own code that no plugin called counts for nobody", () => {
	const loads = attributeProfile([PLUGIN], { ...cpu, samples: [2, 2], timeDeltas: [0, 1000] }, heap([]));
	expect(loads[PLUGIN].cpuMs).toBe(0);
});

test("allocations count for the innermost plugin frame above them", () => {
	const tree = heap([frame(TIDAL, 100, [frame(PLUGIN, 10, [frame(TIDAL, 20)])]), frame(OTHER_PLUGIN, 5, [frame(PLUGIN, 7)])]);
	const loads = attributeProfile([PLUGIN, OTHER_PLUGIN], cpu, tree);

	// The plugin's own 10 and 7 bytes plus the 20 TIDAL allocated for it; the 7 under OTHER_PLUGIN are the inner plugin's
	expect(loads[PLUGIN].bytes).toBe(37);
	expect(loads[OTHER_PLUGIN].bytes).toBe(5);
});

test("without a heap profile, memory is unknown rather than zero", () => {
	expect(attributeProfile([PLUGIN], cpu, undefined)[PLUGIN]).toEqual({ cpuMs: 5, bytes: undefined });
});

test("every asked url gets an entry, also one that never ran", () => {
	const unused = "blob:https://desktop.tidal.com/unused";
	expect(attributeProfile([unused], cpu, heap([]))[unused]).toEqual({ cpuMs: 0, bytes: 0 });
});

test("a profile without samples counts no time", () => {
	expect(attributeProfile([PLUGIN], { nodes: cpu.nodes }, heap([]))[PLUGIN].cpuMs).toBe(0);
});
