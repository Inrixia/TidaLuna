import { expect, test } from "vitest";

import type { ListedPlugin } from "./installedPlugins";
import { orderCaption } from "./orderCaption";

const plugin = (extra: Partial<ListedPlugin> = {}): ListedPlugin => ({ name: "p", installed: true, enabled: true, store: {}, ...extra });

test("orders whose value the card already shows get no caption", () => {
	for (const order of ["name", "name-desc", "enabled", "disabled"] as const) expect(orderCaption(order, plugin(), undefined)).toBeUndefined();
});

test("install orders say when, or that the date wasn't kept", () => {
	expect(orderCaption("newest", plugin({ store: { installedAt: Date.UTC(2026, 11, 6) } }), undefined)).toMatch(/^Installed /);
	expect(orderCaption("oldest", plugin(), undefined)).toBe("Install date unknown: installed before Luna kept it");
});

test("size gives the code size", () => {
	expect(orderCaption("size", plugin({ code: "x".repeat(2048) }), undefined)).toBe("2 KB of code");
	expect(orderCaption("size", plugin(), undefined)).toBe("Code not downloaded yet");
});

test("measured orders give the measure, or why a plugin has none", () => {
	expect(orderCaption("cpu", plugin(), { cpuMs: 12.345, bytes: 3 * 1024 ** 2 })).toBe("12.3 ms of CPU, 3.0 MB still held");
	expect(orderCaption("memory", plugin(), { cpuMs: 1 })).toBe("1.0 ms of CPU, memory not measured");
	expect(orderCaption("memory", plugin(), undefined)).toBe("Not measured: loaded after the last measurement");
	expect(orderCaption("memory", plugin({ enabled: false }), undefined)).toBe("Disabled, so not running");
});
