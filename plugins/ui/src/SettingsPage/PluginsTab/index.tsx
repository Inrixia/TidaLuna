import React from "react";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import Typography from "@mui/material/Typography";

import { LunaPlugin } from "@luna/core";
import { profilePage } from "../../../../lib.native/src/index.native";
import { LunaPluginSettings } from "./LunaPluginSettings";
import { ReloadAllPlugins } from "./ReloadAllPlugins";
import { MEASURE_MS, PluginMeasurement, type Measurement } from "./PluginMeasurement";
import {
	installedPlugins,
	isPluginOrder,
	matchingPluginNames,
	measuredOrders,
	pluginOrders,
	watchInstalledPlugins,
	type PluginOrder,
} from "./installedPlugins";
import { orderCaption } from "./orderCaption";

const orderItems = Object.entries(pluginOrders).map(([value, label]) => (
	<MenuItem key={value} value={value}>
		{label}
	</MenuItem>
));

export const PluginsTab = React.memo(() => {
	const [query, setQuery] = React.useState("");
	const [order, setOrder] = React.useState<PluginOrder>("name");
	const [measurement, setMeasurement] = React.useState<Measurement<LunaPlugin>>({ status: "none" });
	const loads = measurement.status === "done" ? measurement.loads : undefined;
	const readInstalled = () => installedPlugins(Object.values(LunaPlugin.plugins), LunaPlugin.corePlugins, order, loads);
	const [eligible, setEligible] = React.useState(readInstalled);
	React.useEffect(() => watchInstalledPlugins(LunaPlugin.plugins, LunaPlugin.corePlugins, order, loads, setEligible), [order, loads]);

	const measure = async () => {
		setMeasurement({ status: "measuring" });
		// Only a loaded plugin has a module whose frames a profile can name
		const running = eligible.flatMap((plugin) => (plugin.moduleUrl === undefined ? [] : [{ plugin, url: plugin.moduleUrl }]));
		const urls = running.map(({ url }) => url);
		try {
			const { scripts } = await profilePage(urls, MEASURE_MS);
			const measured = new Map(running.map(({ plugin, url }) => [plugin, scripts[url]]));
			setMeasurement({ status: "done", at: Date.now(), loads: measured });
		} catch (err) {
			setMeasurement({ status: "failed", error: err instanceof Error ? err.message : String(err) });
		}
	};
	const onOrderChange = (value: string) => {
		if (!isPluginOrder(value)) return;
		setOrder(value);
		const needsMeasurement = measuredOrders.has(value) && (measurement.status === "none" || measurement.status === "failed");
		if (needsMeasurement) void measure();
	};

	if (!eligible.length) return "You have no plugins installed!";
	const visible = matchingPluginNames(eligible, query);
	return (
		<Stack spacing={2}>
			<Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ width: "100%", alignItems: { sm: "center" } }}>
				<TextField
					fullWidth
					type="search"
					placeholder="Search installed plugins"
					slotProps={{ htmlInput: { "aria-label": "Search installed plugins" } }}
					sx={{ flex: { sm: "1 1 0" }, minWidth: 0 }}
					value={query}
					onChange={(event) => setQuery(event.target.value)}
				/>
				<TextField
					select
					size="small"
					label="Sort by"
					value={order}
					sx={{ minWidth: 180, "& .MuiSelect-icon": { color: "text.secondary" } }}
					onChange={(event) => onOrderChange(event.target.value)}
				>
					{orderItems}
				</TextField>
				<ReloadAllPlugins />
			</Stack>
			{measuredOrders.has(order) && <PluginMeasurement measurement={measurement} onMeasure={() => void measure()} />}
			{!visible.size && <span role="status">No installed plugins match your search.</span>}
			{eligible.map((plugin) => {
				const caption = orderCaption(order, plugin, loads?.get(plugin));
				return (
					<div key={plugin.url} hidden={!visible.has(plugin)}>
						{caption !== undefined && (
							<Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 0.5 }}>
								{caption}
							</Typography>
						)}
						<LunaPluginSettings plugin={plugin} />
					</div>
				);
			})}
		</Stack>
	);
});
