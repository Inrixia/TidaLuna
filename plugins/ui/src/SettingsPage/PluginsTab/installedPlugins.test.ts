import { store } from "oby";
import { expect, test } from "vitest";
import { installedPlugins, matchingPluginNames, watchInstalledPlugins, type ListedPlugin, type PluginLoad } from "./installedPlugins";

const item = (name: string, installed = true, extra: Partial<ListedPlugin> = {}): ListedPlugin => ({
	name,
	installed,
	enabled: true,
	store: {},
	...extra,
});
const z = item("Zulu");
const a = item("alpha");
const core = new Set(["core"]);
const plugins = [z, item("store", false), item("core"), a];

test("updates an already open list after installing its first plugin and after uninstall", async () => {
	const registry = store<Record<string, ListedPlugin>>({});
	const updates: string[][] = [];
	const dispose = watchInstalledPlugins(registry, core, "name", undefined, (plugins) => {
		updates.push(plugins.map((plugin) => plugin.name));
	});

	// The effect is synchronous, so the first update is the empty registry
	expect(updates).toEqual([[]]);

	registry.preview = item("Preview", false);
	await Promise.resolve();
	// Tracked, but not installed yet
	expect(updates.at(-1)).toEqual([]);

	registry.preview.installed = true;
	await Promise.resolve();
	expect(updates.at(-1)).toEqual(["Preview"]);

	delete registry.preview;
	await Promise.resolve();
	expect(updates.at(-1)).toEqual([]);

	// Disposing the effect stops the watching
	dispose();
	registry.other = item("Other");
	await Promise.resolve();
	expect(updates.at(-1)).toEqual([]);
});

test("notices a plugin being added to a registry that already has installed plugins", async () => {
	const registry = store<Record<string, ListedPlugin>>({ Zulu: item("Zulu"), core: item("core") });
	const updates: string[][] = [];
	const dispose = watchInstalledPlugins(registry, core, "name", undefined, (plugins) => {
		updates.push(plugins.map((plugin) => plugin.name));
	});

	registry.alpha = item("alpha", false);
	await Promise.resolve();
	expect(updates.at(-1)).toEqual(["Zulu"]);

	registry.alpha.installed = true;
	await Promise.resolve();
	expect(updates.at(-1)).toEqual(["alpha", "Zulu"]);

	dispose();
});

test("watchInstalledPlugins applies the core filter and sort direction on every update", async () => {
	const registry = store<Record<string, ListedPlugin>>({ Zulu: item("Zulu"), core: item("core"), alpha: item("alpha") });
	const updates: string[][] = [];
	const dispose = watchInstalledPlugins(registry, core, "name-desc", undefined, (plugins) => {
		updates.push(plugins.map((plugin) => plugin.name));
	});

	expect(updates).toEqual([["Zulu", "alpha"]]);

	registry.beta = item("beta");
	await Promise.resolve();
	expect(updates.at(-1)).toEqual(["Zulu", "beta", "alpha"]);

	dispose();
});

test("sorts installed non-core plugins in either direction without changing registry order", () => {
	expect(installedPlugins(plugins, core, "name")).toEqual([a, z]);
	expect(installedPlugins(plugins, core, "name-desc")).toEqual([z, a]);
	expect(plugins[0]).toBe(z);
	expect(plugins.map((plugin) => plugin.name)).toEqual(["Zulu", "store", "core", "alpha"]);
	expect(installedPlugins([], core, "name")).toEqual([]);
});

test("collates case-insensitively, so uppercase names don't jump to the front", () => {
	expect(installedPlugins([item("Zulu"), item("alpha")], new Set(), "name").map((plugin) => plugin.name)).toEqual(["alpha", "Zulu"]);
	expect(installedPlugins([item("Zulu"), item("alpha")], new Set(), "name-desc").map((plugin) => plugin.name)).toEqual(["Zulu", "alpha"]);
});

test("filters out core and not installed plugins", () => {
	expect(installedPlugins(plugins, core, "name").map((plugin) => plugin.name)).toEqual(["alpha", "Zulu"]);
	expect(installedPlugins(plugins, new Set(), "name").map((plugin) => plugin.name)).toEqual(["alpha", "core", "Zulu"]);
	expect(installedPlugins([item("only", false)], core, "name")).toEqual([]);
});

test("matches partial names ignoring case and surrounding whitespace", () => {
	const list = installedPlugins(plugins, core, "name-desc");
	expect([...matchingPluginNames(list, "  LP  ")]).toEqual([a]);
	expect([...matchingPluginNames(list, "   ")]).toEqual([z, a]);
	expect(matchingPluginNames(list, "store").size).toBe(0);
	// Lowercases the plugin names too, and an uninstalled plugin can still match
	expect([...matchingPluginNames(plugins, "ZULU")]).toEqual([z]);
	expect([...matchingPluginNames(plugins, "core")]).toEqual([item("core")]);
});

const byNames = (plugins: ListedPlugin[]) => plugins.map((plugin) => plugin.name);

test("enabled or disabled first, by name within each group", () => {
	const list = [item("b", true, { enabled: false }), item("a", true, { enabled: false }), item("c"), item("d")];
	expect(byNames(installedPlugins(list, new Set(), "enabled"))).toEqual(["c", "d", "a", "b"]);
	expect(byNames(installedPlugins(list, new Set(), "disabled"))).toEqual(["a", "b", "c", "d"]);
});

test("newest or oldest install first, plugins installed before the date was kept last either way", () => {
	const list = [item("unknown"), item("old", true, { store: { installedAt: 1 } }), item("new", true, { store: { installedAt: 2 } })];
	expect(byNames(installedPlugins(list, new Set(), "newest"))).toEqual(["new", "old", "unknown"]);
	expect(byNames(installedPlugins(list, new Set(), "oldest"))).toEqual(["old", "new", "unknown"]);
});

test("most CPU or memory first, plugins the profile didn't count last", () => {
	const busy = item("busy");
	const heavy = item("heavy");
	const off = item("off", true, { enabled: false });
	const loads = new Map<ListedPlugin, PluginLoad>([
		[busy, { cpuMs: 30, bytes: 1 }],
		[heavy, { cpuMs: 1, bytes: 9000 }],
	]);
	expect(byNames(installedPlugins([off, heavy, busy], new Set(), "cpu", loads))).toEqual(["busy", "heavy", "off"]);
	expect(byNames(installedPlugins([off, busy, heavy], new Set(), "memory", loads))).toEqual(["heavy", "busy", "off"]);
	// Before any measurement, the list stays by name
	expect(byNames(installedPlugins([off, heavy, busy], new Set(), "cpu"))).toEqual(["busy", "heavy", "off"]);
});

test("largest code first, counted in UTF-8 bytes, a plugin without code last", () => {
	const ascii = item("ascii", true, { code: "aaaa" });
	// Three characters but six bytes
	const accents = item("accents", true, { code: "ééé" });
	const empty = item("empty");
	expect(byNames(installedPlugins([empty, ascii, accents], new Set(), "size"))).toEqual(["accents", "ascii", "empty"]);
});
