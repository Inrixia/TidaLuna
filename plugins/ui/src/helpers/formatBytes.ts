const KB = 1024;
const MB = 1024 ** 2;
const GB = 1024 ** 3;

/** A byte count for people: GB with two decimals, MB with one, whole KB under a megabyte */
export const formatBytes = (bytes: number) => {
	if (bytes >= GB) return `${(bytes / GB).toFixed(2)} GB`;
	if (bytes >= MB) return `${(bytes / MB).toFixed(1)} MB`;
	return `${Math.round(bytes / KB)} KB`;
};
