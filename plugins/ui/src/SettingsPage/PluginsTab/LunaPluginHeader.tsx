import type { LunaAuthor } from "@luna/core";

import Box, { type BoxProps } from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";

import React, { type PropsWithChildren, type ReactNode } from "react";

import { LunaAuthorDisplay, LunaLink } from "../../components";

export interface LunaPluginComponentProps extends PropsWithChildren {
	name: string;
	version?: string;
	link?: string;
	loadError?: string;
	author?: LunaAuthor | string;
	desc?: ReactNode;
	sx?: BoxProps["sx"];
	aiGenerated?: boolean;
}
export const LunaPluginHeader = React.memo(({ name, version, loadError, author, desc, children, sx, link, aiGenerated }: LunaPluginComponentProps) => (
	<Box sx={sx}>
		<Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
			<Typography variant="h6">
				<LunaLink href={link}>{name}</LunaLink>
				{aiGenerated && (
					<Box
						component="span"
						sx={{
							display: "inline-flex",
							alignItems: "center",
							justifyContent: "center",
							gap: 0.5,
							paddingX: 0.5,
							border: "1px solid #D4AF37",
							borderRadius: 1,
							color: "#D4AF37",
							fontSize: "0.7rem",
							lineHeight: 1.4,
							textAlign: "center",
							verticalAlign: "middle",
						}}
					>
						AI generated
						<Tooltip title="This plugin is completely or mostly AI generated">
							<Box
								component="span"
								tabIndex={0}
								aria-label="AI-generated plugin information"
								sx={{
									fontSize: "0.75rem",
									lineHeight: 1,
									cursor: "help",
								}}
							>
							</Box>
						</Tooltip>
					</Box>
				)}
				{version && <Typography variant="caption" style={{ opacity: 0.7, marginLeft: 6 }} children={version} />}
			</Typography>
			{children}
			{loadError && (
				<Typography
					variant="caption"
					sx={{
						color: "white",
						fontWeight: 500,
						backgroundColor: "rgba(256, 0, 0, 0.5)",
						padding: 1,
						borderRadius: 1,
						paddingTop: 1.5,
					}}
					children={loadError}
				/>
			)}
			<Box sx={{ flexGrow: 1 }} /> {/* This pushes the author section to the right */}
			{author && <LunaAuthorDisplay author={author} />}
		</Stack>
		{desc && <Typography variant="subtitle2" gutterBottom children={desc} />}
	</Box>
));
