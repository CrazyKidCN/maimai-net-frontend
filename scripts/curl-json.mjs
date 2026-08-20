import { spawn } from "node:child_process";

function quoteConfig(value) {
  return `"${String(value).replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;
}

export function curlJson(url, params = {}, options = {}) {
  const { timeoutSeconds = 10, sensitiveValues = [] } = options;
  const lines = [
    `url = ${quoteConfig(url)}`,
    "silent",
    "show-error",
    "fail-with-body",
    `max-time = ${timeoutSeconds}`,
  ];
  if (Object.keys(params).length) {
    lines.push("get");
    for (const [key, value] of Object.entries(params)) {
      lines.push(`data-urlencode = ${quoteConfig(`${key}=${value}`)}`);
    }
  }

  return new Promise((resolve, reject) => {
    const child = spawn("curl", ["--config", "-"], {
      stdio: ["pipe", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) {
        let safeMessage = stderr.trim() || `curl exited with code ${code}`;
        for (const secret of sensitiveValues) {
          if (secret)
            safeMessage = safeMessage.replaceAll(secret, "[redacted]");
        }
        reject(new Error(safeMessage));
        return;
      }
      try {
        resolve(JSON.parse(stdout));
      } catch {
        reject(new Error("curl returned invalid JSON"));
      }
    });
    child.stdin.end(`${lines.join("\n")}\n`);
  });
}
