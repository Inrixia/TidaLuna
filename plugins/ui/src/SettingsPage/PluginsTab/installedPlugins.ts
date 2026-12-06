import { effect } from "oby";

import type { profilePage } from "../../../../lib.native/src/index.native";

const byName = new Intl.Collator(undefined, { sensitivity: "base" });
const utf8 = new TextEncoder();

/** The Plugins tab sort menu, in menu order */
export const pluginOrders = {
	name: "Name A–Z",
	"name-desc": "Name Z–A",
	enabled: "Enabled first",
	disabled: "Disabled first",
	newest: "Newest installed",
	oldest: "Oldest installed",
	cpu: "Most CPU",
	memory: "Most memory",
	size: "Largest code",
} as const;
export type PluginOrder = keyof typeof pluginOrders;
export const isPluginOrder = (value: string): value is PluginOrder => Object.hasOwn(pluginOrders, value);
/** Orders that rank plugins by a profile of TIDAL's page, which has to be taken first */
export const measuredOrders: ReadonlySet<PluginOrder> = new Set(["cpu", "memory"]);

/** What one profile of TIDAL's page counted for a plugin: CPU ms, and bytes still held unless the heap didn't answer */
export type PluginLoad = Awaited<ReturnType<typeof profilePage>>["scripts"][string];

/** The parts of a LunaPlugin the Plugins tab lists and sorts by */
export type ListedPlugin = { installed: boolean; name: string; enabled: boolean; code?: string; store: { installedAt?: number } };

export const codeBytes = (plugin: ListedPlugin) => (plugin.code === undefined ? undefined : utf8.encode(plugin.code).byteLength);

/** Compares two values, largest or smallest first; a plugin without one goes last either way */
const compareKnown = (a: number | undefined, b: number | undefined, largestFirst: boolean) => {
	if (a === undefined || b === undefined) return Number(a === undefined) - Number(b === undefined);
	return largestFirst ? b - a : a - b;
};

/**
 * Installed non-core plugins in `order`, by name among equals. `loads` is the last profile of TIDAL's page, for the
 * measured orders: a plugin it didn't count comes last.
 */
export const installedPlugins = <T extends ListedPlugin>(
	plugins: T[],
	core: ReadonlySet<string>,
	order: PluginOrder,
	loads?: ReadonlyMap<T, PluginLoad>,
) => {
	const listed = plugins.filter((plugin) => plugin.installed && !core.has(plugin.name));
	// Encodes each plugin's code once, not once per comparison
	const sizes = order === "size" ? new Map(listed.map((plugin) => [plugin, codeBytes(plugin)])) : undefined;
	const compare = (a: T, b: T) => {
		switch (order) {
			case "name":
				return 0;
			case "name-desc":
				return byName.compare(b.name, a.name);
			case "enabled":
				return Number(b.enabled) - Number(a.enabled);
			case "disabled":
				return Number(a.enabled) - Number(b.enabled);
			case "newest":
				return compareKnown(a.store.installedAt, b.store.installedAt, true);
			case "oldest":
				return compareKnown(a.store.installedAt, b.store.installedAt, false);
			case "cpu":
				return compareKnown(loads?.get(a)?.cpuMs, loads?.get(b)?.cpuMs, true);
			case "memory":
				return compareKnown(loads?.get(a)?.bytes, loads?.get(b)?.bytes, true);
			case "size":
				return compareKnown(sizes?.get(a), sizes?.get(b), true);
		}
	};
	return listed.sort((a, b) => compare(a, b) || byName.compare(a.name, b.name));
};

export function matchingPluginNames<T extends { name: string }>(plugins: T[], query: string) {
	const search = query.trim().toLocaleLowerCase();
	return new Set(plugins.filter((plugin) => plugin.name.toLocaleLowerCase().includes(search)));
}

export const watchInstalledPlugins = <T extends ListedPlugin>(
	registry: Record<string, T>,
	core: ReadonlySet<string>,
	order: PluginOrder,
	loads: ReadonlyMap<T, PluginLoad> | undefined,
	update: (plugins: T[]) => void,
) =>
	// Track registry membership as well as install flags, including when the tab first opens empty.
	effect(() => update(installedPlugins(Object.values(registry), core, order, loads)), { sync: true });
