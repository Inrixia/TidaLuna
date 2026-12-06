import React from "react";

import Button from "@mui/material/Button";
import LinearProgress from "@mui/material/LinearProgress";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

import type { PluginLoad } from "./installedPlugins";

export const MEASURE_MS = 5000;

export type Measurement<T> =
	| { status: "none" }
	| { status: "measuring" }
	| { status: "done"; at: number; loads: ReadonlyMap<T, PluginLoad> }
	| { status: "failed"; error: string };

const measuredAt = new Intl.DateTimeFormat(undefined, { timeStyle: "medium" });
const seconds = MEASURE_MS / 1000;

/** What the CPU and memory orders rest on, and a way to take the measurement again */
export const PluginMeasurement = <T,>({ measurement, onMeasure }: { measurement: Measurement<T>; onMeasure: () => void }) => {
	if (measurement.status === "measuring") {
		return (
			<Stack spacing={1} role="status">
				<LinearProgress />
				<Typography variant="caption">Measuring each plugin's CPU and memory in TIDAL's page for {seconds} seconds…</Typography>
			</Stack>
		);
	}

	let text = "Not measured yet.";
	if (measurement.status === "done") {
		const time = measuredAt.format(measurement.at);
		const isMemoryMissing = [...measurement.loads.values()].some((load) => load.bytes === undefined);
		const memory = isMemoryMissing ? " Memory didn't answer this time, measure again for it." : "";
		text = `Measured over ${seconds} seconds at ${time}: CPU time, and memory allocated meanwhile that is still held. TIDAL's page only, native code isn't counted.${memory}`;
	} else if (measurement.status === "failed") {
		text = `Measuring failed: ${measurement.error}`;
	}
	return (
		<Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
			<Typography variant="caption" sx={{ flex: 1 }} role="status">
				{text}
			</Typography>
			<Button size="small" variant="outlined" onClick={onMeasure}>
				{measurement.status === "none" ? "Measure" : "Measure again"}
			</Button>
		</Stack>
	);
};
