import { writeSync } from "node:fs";
import { isMainThread, Worker, workerData } from "node:worker_threads";

const MB = 2 ** 20;

type GuardData = { memoryGuard: { limitMb: number; intervalMs: number; label: string } };

/**
 * Kills this process once its resident memory passes `limitMb`. The check runs on a worker
 * thread, so it still runs while the main thread is stuck in a synchronous loop, and it reads the
 * whole process's RSS, so it also catches memory outside the V8 heap (typed arrays, buffers),
 * which `--max-old-space-size` does not bound. The worker doesn't keep the process alive.
 */
export const guardMemory = (limitMb: number, intervalMs = 100) => {
  const data: GuardData = { memoryGuard: { limitMb, intervalMs, label: process.argv[1] ?? "node" } };
  // Without its own execArgv the worker inherits the process's, and flags such as --input-type
  // or the test runner's stop it from loading.
  const worker = new Worker(new URL(import.meta.url), { workerData: data, execArgv: [] });
  // An unhandled worker error would end the process it guards; say the guard is off instead.
  worker.on("error", (error) => writeSync(2, `\nmemory guard: off for ${data.memoryGuard.label}: ${error}\n`));
  worker.unref();
  return worker;
};

const isGuardData = (data: unknown): data is GuardData =>
  typeof data === "object" && data !== null && "memoryGuard" in data;

if (!isMainThread && isGuardData(workerData)) {
  const { limitMb, intervalMs, label } = workerData.memoryGuard;
  setInterval(() => {
    const rssMb = Math.round(process.memoryUsage.rss() / MB);
    if (rssMb <= limitMb) return;
    // Written straight to fd 2: a worker's process.stderr goes through the main thread, which may be stuck.
    writeSync(2, `\nmemory guard: ${label} uses ${rssMb} MB, past its ${limitMb} MB limit; killing it.\n`);
    process.kill(process.pid, "SIGKILL");
  }, intervalMs);
}
