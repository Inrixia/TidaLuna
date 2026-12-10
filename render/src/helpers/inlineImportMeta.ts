const importMeta = /\bimport\.meta\b/g;

/**
 * Replaces `import.meta` with an object holding the module's `url` and `resolve`, for code quartz runs from a blob.
 * Quartz takes `import.meta` for an import with no name, which resolves to the module itself and waits on it forever.
 */
export const inlineImportMeta = (code: string, moduleUrl: string) => {
	const url = JSON.stringify(moduleUrl);
	return code.replace(importMeta, `({url:${url},resolve:(specifier)=>new URL(specifier,${url}).href})`);
};
