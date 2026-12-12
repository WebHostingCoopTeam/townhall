import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

/**
 * Atomically replace a file: write to a temp file in the same directory,
 * fsync, then rename over the target. A crash mid-write can no longer
 * truncate the ledger to a half-written JSON document.
 */
export function atomicWriteFileSync(filepath, contents) {
  const dir = path.dirname(filepath);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = path.join(dir, "." + path.basename(filepath) + ".tmp-" + process.pid + "-" + randomUUID());
  try {
    fs.writeFileSync(tmp, contents, { encoding: "utf8", mode: 0o600 });
    const fd = fs.openSync(tmp, "r");
    try { fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    fs.renameSync(tmp, filepath);
    try {
      const dirFd = fs.openSync(dir, "r");
      try { fs.fsyncSync(dirFd); } finally { fs.closeSync(dirFd); }
    } catch { /* directory fsync unsupported on some filesystems */ }
  } catch (err) {
    try { fs.unlinkSync(tmp); } catch { /* already gone */ }
    throw err;
  }
}

/**
 * Move a corrupt state file aside for operator recovery instead of
 * silently discarding it. Returns the quarantine path.
 */
export function quarantineCorruptFile(filepath) {
  const dest = filepath + ".corrupt-" + new Date().toISOString().replace(/[:.]/g, "-");
  fs.renameSync(filepath, dest);
  return dest;
}

export function fileSignature(filepath) {
  try {
    const stat = fs.statSync(filepath);
    return stat.mtimeMs + ":" + stat.size + ":" + stat.ino;
  } catch {
    return null;
  }
}
