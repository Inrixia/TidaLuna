// Pure attribution of a profile of TIDAL's page to scripts, kept apart so it can be tested without Electron.

type CallFrame = { url: string };
/** The parts of a DevTools Protocol `Profiler.Profile` read here */
export type CpuProfile = { nodes: { id: number; callFrame: CallFrame; children?: number[] }[]; samples?: number[]; timeDeltas?: number[] };
/** The parts of a DevTools Protocol `HeapProfiler.SamplingHeapProfileNode` read here */
export type HeapProfileNode = { callFrame: CallFrame; selfSize: number; children: HeapProfileNode[] };
/** CPU time in ms, and bytes of the sampled allocations still alive when the heap profile was read (undefined without one) */
export type ScriptLoad = { cpuMs: number; bytes?: number };

/**
 * What each of `scriptUrls` cost in a CPU profile and, when there is one, a sampling heap profile. A sample or an
 * allocation counts for the innermost frame on its stack whose url is one of them, so the time a plugin spends calling
 * into TIDAL or Luna is its own.
 */
export const attributeProfile = (
	scriptUrls: readonly string[],
	cpu: CpuProfile,
	heap: HeapProfileNode | undefined,
): Record<string, ScriptLoad> => {
	const loads = new Map(scriptUrls.map((url): [string, ScriptLoad] => [url, { cpuMs: 0, bytes: heap === undefined ? undefined : 0 }]));

	const nodes = new Map(cpu.nodes.map((node) => [node.id, node]));
	const parents = new Map<number, number>();
	for (const node of cpu.nodes) for (const child of node.children ?? []) parents.set(child, node.id);
	const owners = new Map<number, ScriptLoad | undefined>();
	const ownerOf = (id: number): ScriptLoad | undefined => {
		if (owners.has(id)) return owners.get(id);
		const url = nodes.get(id)?.callFrame.url;
		const ownLoad = url === undefined ? undefined : loads.get(url);
		const parent = parents.get(id);
		const owner = ownLoad ?? (parent === undefined ? undefined : ownerOf(parent));
		owners.set(id, owner);
		return owner;
	};

	const { samples = [], timeDeltas = [] } = cpu;
	samples.forEach((id, index) => {
		const owner = ownerOf(id);
		// timeDeltas[i] is the time before sample i, so a sample lasts until the next one is taken
		const durationUs = timeDeltas[index + 1] ?? 0;
		if (owner !== undefined) owner.cpuMs += durationUs / 1000;
	});

	const addAllocations = (node: HeapProfileNode, ancestorOwner: ScriptLoad | undefined) => {
		const owner = loads.get(node.callFrame.url) ?? ancestorOwner;
		if (owner !== undefined) owner.bytes = (owner.bytes ?? 0) + node.selfSize;
		for (const child of node.children) addAllocations(child, owner);
	};
	if (heap !== undefined) addAllocations(heap, undefined);

	return Object.fromEntries(loads);
};
