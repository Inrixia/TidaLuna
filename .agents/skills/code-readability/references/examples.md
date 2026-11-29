# Readability examples

One rule each. Apply where the "before" is hard to read, not to code that is already clear.

## Extract Variable

```js
// before
if (platform.toUpperCase().includes("MAC") && browser.toUpperCase().includes("IE") && resize > 0) {}

// after
const isMacOs = platform.toUpperCase().includes("MAC");
const isIe = browser.toUpperCase().includes("IE");
const wasResized = resize > 0;
if (isMacOs && isIe && wasResized) {}
```

## Values built inline

```js
// before
.map((name) => ({ name, path: [join(root, ".agents", "skills", name, "SKILL.md"), join(home, "skills", name, "SKILL.md")].find(existsSync) }))

// after
.map((name) => {
	const vendoredPath = join(root, ".agents", "skills", name, "SKILL.md");
	const installedPath = join(home, "skills", name, "SKILL.md");
	return { name, path: [vendoredPath, installedPath].find(existsSync) };
})
```

## Named ternary branches

```js
// before
const how = agent === "claude"
	? `Skill tool: ${missing.map((s) => `\`${s.name}\``).join(", ")}`
	: `view_file each: ${missing.map((s) => s.path).join(", ")}`;

// after
const skillToolCall = `Skill tool: ${missing.map((s) => `\`${s.name}\``).join(", ")}`;
const filesToView = `view_file each: ${missing.map((s) => s.path).join(", ")}`;
const how = agent === "claude" ? skillToolCall : filesToView;
```

## Explaining constant

```js
// before
if (/[\\/]\.(ssh|aws|gnupg)[\\/]/i.test(path)) return true;

// after
const CREDENTIAL_DIR = /[\\/]\.(ssh|aws|gnupg)[\\/]/i;
if (CREDENTIAL_DIR.test(path)) return true;
```

## Guard clauses

```js
// before
function payAmount(employee) {
	if (!employee.isSeparated) {
		if (!employee.isRetired) return normalPay(employee);
	}
	return 0;
}

// after
function payAmount(employee) {
	if (employee.isSeparated || employee.isRetired) return 0;
	return normalPay(employee);
}
```

## Chunk statements

```js
// before
const raw = await readStdin();
const { session_id, agent_id } = JSON.parse(raw);
const agentKey = agent_id ? `${session_id}-${agent_id}` : session_id;
const reason = checkEdit(agentKey, file);
if (reason) deny(reason);

// after
const raw = await readStdin();
const { session_id, agent_id } = JSON.parse(raw);

const agentKey = agent_id ? `${session_id}-${agent_id}` : session_id;
const reason = checkEdit(agentKey, file);
if (reason) deny(reason);
```

## Names wide enough for their scope

```js
// before: s and d live across a dozen lines
const s = join(srcDir, entry.name);
const d = join(dstDir, entry.name);

// after
const sourceFile = join(srcDir, entry.name);
const linkedFile = join(dstDir, entry.name);
```

## Leave it alone

Already reads as prose; extracting anything adds names without meaning.

```js
const allow = () => respond({ decision: "allow" });
const deny = (reason) => respond({ decision: "deny", reason });
```
