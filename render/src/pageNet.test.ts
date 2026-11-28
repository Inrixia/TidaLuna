import { beforeEach, describe, expect, test, vi } from "vitest";

/** pageNet.ts: finding the calling plugin, the toast on a block, the settings luna.fetch takes, and the hooks it installs */
const mocks = vi.hoisted(() => ({
	installPageNet: vi.fn(),
	fromStack: vi.fn(),
	warn: vi.fn(),
	err: vi.fn(),
	current: vi.fn(),
	core: {
		pageConnect: vi.fn(),
		fetch: vi.fn(),
		askHost: vi.fn(),
		info: vi.fn(),
	},
}));
vi.stubGlobal("__LunaCore", mocks.core);
vi.mock("./helpers/pageNetHooks", () => ({ installPageNet: mocks.installPageNet }));
vi.mock("./LunaPlugin", () => ({ LunaPlugin: { fromStack: mocks.fromStack } }));
vi.mock("./ReactiveStore", () => ({ ReactiveStore: { getStore: () => ({ current: mocks.current }) } }));
vi.mock("./trace", () => ({ coreTrace: { withSource: () => ({ trace: { msg: { warn: mocks.warn }, err: mocks.err } }) } }));

const { callingPlugin, settingsFor, toastBlocked, toastIfRefused } = await import("./pageNet");
type Hooks = Record<string, (...args: any[]) => any>;
const hooks = mocks.installPageNet.mock.calls[0][1] as Hooks;

beforeEach(() => {
	vi.clearAllMocks();
});

describe("callingPlugin", () => {
	test("reads the stack deeper than the default and puts the limit back", () => {
		const plugin = { url: "u" };
		let limit = 0;
		mocks.fromStack.mockImplementation(() => {
			limit = Error.stackTraceLimit;
			return plugin;
		});
		const before = Error.stackTraceLimit;

		expect(callingPlugin()).toBe(plugin);
		expect(limit).toBe(50);
		expect(Error.stackTraceLimit).toBe(before);
	});
});

describe("toasts", () => {
	test("one toast for a plugin and host, with the reason", () => {
		toastBlocked("pluginA", "host.example", "denied");
		toastBlocked("pluginA", "host.example", "denied");
		expect(mocks.warn).toHaveBeenCalledTimes(1);
		expect(mocks.warn).toHaveBeenCalledWith("Blocked: pluginA -> host.example (denied). Luna Settings > Network");
	});

	test("a refusal is toasted, any other error is not", () => {
		toastIfRefused("pluginB", "host.example", new Error("luna.fetch refused host: not accepted"));
		expect(mocks.warn).toHaveBeenCalledTimes(1);
		toastIfRefused("pluginB", "other.example", new Error("socket hang up"));
		expect(mocks.warn).toHaveBeenCalledTimes(1);
	});
});

describe("settingsFor", () => {
	test("is undefined for a plugin whose hosts name no settings", async () => {
		mocks.core.info.mockResolvedValue({ hosts: ["api.example.com"] });
		expect(await settingsFor({ url: "https://store/none", name: "none" } as never)).toBeUndefined();
	});

	test("reads the live values of the settings its hosts name, caching the lookup", async () => {
		mocks.core.info.mockResolvedValue({ hosts: ["{setting:server}"] });
		mocks.current.mockResolvedValue({ server: "https://mine.example" });
		const plugin = { url: "https://store/some", name: "some" } as never;

		expect(await settingsFor(plugin)).toStrictEqual({ server: "https://mine.example" });
		await settingsFor(plugin);

		expect(mocks.core.info).toHaveBeenCalledTimes(1);
	});

	test("a failing info lookup means no settings", async () => {
		mocks.core.info.mockRejectedValue(new Error("gone"));
		expect(await settingsFor({ url: "https://store/err", name: "err" } as never)).toBeUndefined();
	});
});

describe("the hooks it installs", () => {
	test("hand each call to Luna core and the trace", async () => {
		await hooks.pageConnect();
		await hooks.lunaFetch("u", { url: "x" }, { a: 1 });
		await hooks.askHost("u", "t", { a: 1 });
		expect(mocks.core.pageConnect).toHaveBeenCalled();
		expect(mocks.core.fetch).toHaveBeenCalledWith("u", { url: "x" }, { a: 1 });
		expect(mocks.core.askHost).toHaveBeenCalledWith("u", "t", { a: 1 });

		hooks.warn("careful");
		hooks.error("bad", new Error("e"));
		expect(mocks.warn).toHaveBeenCalledWith("careful");
		expect(mocks.err).toHaveBeenCalledWith("bad", expect.any(Error));

		hooks.blocked("who", "target", "why");
		hooks.refused("who", "target2", new Error("luna.fetch refused host: x"));
		expect(mocks.warn).toHaveBeenCalledTimes(3);
	});

	test("find the calling plugin and its settings", async () => {
		mocks.core.info.mockResolvedValue({ hosts: [] });
		mocks.fromStack.mockReturnValue({ url: "https://store/hook" });
		expect(hooks.callingPlugin()).toStrictEqual({ url: "https://store/hook" });
		expect(await hooks.settingsFor({ url: "https://store/hook", name: "hook" })).toBeUndefined();
	});
});
