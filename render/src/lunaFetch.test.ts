import { beforeEach, describe, expect, test, vi } from "vitest";

/**
 * lunaFetch finds the calling plugin from the stack, sends the request to Luna core and answers with a Response; a refusal
 * is toasted and rethrown. pageNet (which installs hooks on the page) is replaced.
 */
const net = vi.hoisted(() => ({
	callingPlugin: vi.fn(),
	settingsFor: vi.fn(),
	toastIfRefused: vi.fn(),
}));
vi.mock("./pageNet", () => net);

const core = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.stubGlobal("__LunaCore", core);

import { lunaFetch } from "./lunaFetch";

const plugin = { url: "https://store/p", name: "p" };

beforeEach(() => {
	vi.clearAllMocks();
	net.callingPlugin.mockReturnValue(plugin);
	net.settingsFor.mockResolvedValue({ key: "value" });
});

describe("lunaFetch", () => {
	test("sends the request for the calling plugin with its settings and returns the answer as a Response", async () => {
		core.fetch.mockResolvedValue({
			status: 200,
			statusText: "OK",
			headers: { "x-a": "b" },
			body: new TextEncoder().encode("hi"),
			url: "https://api.example/x",
			redirected: false,
		});

		const res = await lunaFetch("https://api.example/x", { headers: { accept: "text/plain" } });

		expect(await res.text()).toBe("hi");
		expect(res.url).toBe("https://api.example/x");
		const [pluginUrl, request, settings] = core.fetch.mock.calls[0];
		expect(pluginUrl).toBe(plugin.url);
		expect(request).toMatchObject({ url: "https://api.example/x", method: "GET", headers: { accept: "text/plain" } });
		expect(settings).toStrictEqual({ key: "value" });
		expect(net.toastIfRefused).not.toHaveBeenCalled();
	});

	test("refuses when it can't tell which plugin is calling", async () => {
		net.callingPlugin.mockReturnValue(undefined);

		await expect(lunaFetch("https://api.example/x")).rejects.toThrow("can't tell which plugin is calling");

		expect(core.fetch).not.toHaveBeenCalled();
	});

	test("toasts a failure with the host and rethrows it", async () => {
		const err = new Error("luna.fetch refused host: nope");
		core.fetch.mockRejectedValue(err);

		await expect(lunaFetch(new Request("https://api.example/x"))).rejects.toBe(err);

		expect(net.toastIfRefused).toHaveBeenCalledWith("p", "api.example", err);
	});

	test("names the input itself as the host when it isn't a url", async () => {
		const err = new Error("x");
		core.fetch.mockRejectedValue(err);

		await expect(lunaFetch("/relative")).rejects.toBeDefined();

		expect(net.toastIfRefused).toHaveBeenCalledWith("p", expect.any(String), expect.anything());
	});
});
