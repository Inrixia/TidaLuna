import { describe, expect, test } from "vitest";

import { inlineImportMeta } from "./inlineImportMeta";

const moduleUrl = "https://desktop.tidal.com/assets/framework.js";

// Runs code the way a module body would, returning the value of its last expression
const run = (code: string) => new Function(`return ${code}`)();

describe("inlineImportMeta", () => {
	test("leaves no import.meta for quartz to take for an import of the module itself", () => {
		const code = "function u(e){return import.meta.resolve?import.meta.resolve(e):new URL(e,import.meta.url).href}";

		expect(inlineImportMeta(code, moduleUrl)).not.toContain("import.meta");
	});

	test("import.meta.url is the module's url", () => {
		expect(run(inlineImportMeta("import.meta.url", moduleUrl))).toBe(moduleUrl);
	});

	test("import.meta.resolve resolves against the module's url", () => {
		expect(run(inlineImportMeta('import.meta.resolve("./vendor.js")', moduleUrl))).toBe("https://desktop.tidal.com/assets/vendor.js");
	});

	test("leaves names that only contain import.meta alone", () => {
		const code = "my_import.metadata";

		expect(inlineImportMeta(code, moduleUrl)).toBe(code);
	});
});
