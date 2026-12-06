import { formatBytes } from "../../helpers/formatBytes";
import { codeBytes, type ListedPlugin, type PluginLoad, type PluginOrder } from "./installedPlugins";

const installDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

/** The value a plugin is sorted by, shown above its card. Undefined for orders that show it already (name, enabled) */
export const orderCaption = (order: PluginOrder, plugin: ListedPlugin, load: PluginLoad | undefined): string | undefined => {
	switch (order) {
		case "newest":
		case "oldest": {
			const { installedAt } = plugin.store;
			return installedAt === undefined ? "Install date unknown: installed before Luna kept it" : `Installed ${installDate.format(installedAt)}`;
		}
		case "size": {
			const bytes = codeBytes(plugin);
			return bytes === undefined ? "Code not downloaded yet" : `${formatBytes(bytes)} of code`;
		}
		case "cpu":
		case "memory":
			if (load !== undefined) {
				const memory = load.bytes === undefined ? "memory not measured" : `${formatBytes(load.bytes)} still held`;
				return `${load.cpuMs.toFixed(1)} ms of CPU, ${memory}`;
			}
			return plugin.enabled ? "Not measured: loaded after the last measurement" : "Disabled, so not running";
		case "name":
		case "name-desc":
		case "enabled":
		case "disabled":
			return undefined;
	}
};
