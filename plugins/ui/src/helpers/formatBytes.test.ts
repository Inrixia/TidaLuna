import { expect, test } from "vitest";

import { formatBytes } from "./formatBytes";

test.for([
	[0, "0 KB"],
	[1536, "2 KB"],
	[1024 ** 2, "1.0 MB"],
	[1.5 * 1024 ** 3, "1.50 GB"],
] as const)("%d bytes read as %s", ([bytes, text]) => {
	expect(formatBytes(bytes)).toBe(text);
});
