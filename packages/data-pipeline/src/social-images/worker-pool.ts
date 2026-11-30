import { Worker } from "node:worker_threads";

import type {
  CountryBatchTask,
  RootTask,
  TaskItemResult,
  WorkerResponse,
  WorkerTask,
} from "./generate-images-worker";

export type TaskInput =
  | Omit<RootTask, "taskId">
  | Omit<CountryBatchTask, "taskId">;

/**
 * Bounded worker pool that dispatches OG render tasks across available CPU cores.
 */
export class WorkerPool {
  private readonly workers: Worker[] = [];
  private readonly idleWorkers: Worker[] = [];
  private readonly queue: Array<{
    task: WorkerTask;
    resolve: (results: TaskItemResult[]) => void;
    reject: (err: Error) => void;
  }> = [];
  private readonly inflight = new Map<
    number,
    {
      worker: Worker;
      resolve: (results: TaskItemResult[]) => void;
      reject: (err: Error) => void;
    }
  >();
  private nextTaskId = 1;
  private closed = false;

  constructor(workerUrl: URL, size: number) {
    for (let i = 0; i < size; i++) {
      const worker = new Worker(workerUrl);
      worker.on("message", (msg: WorkerResponse) => {
        const entry = this.inflight.get(msg.taskId);
        if (!entry) return;
        this.inflight.delete(msg.taskId);
        this.idleWorkers.push(entry.worker);
        this.drain();

        if ("error" in msg) {
          entry.reject(new Error(msg.error));
        } else {
          entry.resolve(msg.results);
        }
      });

      worker.on("error", (err: unknown) => {
        this.failWorker(
          worker,
          err instanceof Error ? err : new Error(String(err)),
        );
      });

      worker.on("exit", (code) => {
        if (!this.closed && code !== 0) {
          this.failWorker(
            worker,
            new Error(`OG worker exited unexpectedly with code ${code}`),
          );
        }
      });

      this.workers.push(worker);
      this.idleWorkers.push(worker);
    }
  }

  private failWorker(worker: Worker, err: Error): void {
    for (const [taskId, entry] of this.inflight) {
      if (entry.worker === worker) {
        this.inflight.delete(taskId);
        entry.reject(err);
      }
    }
  }

  run(input: TaskInput): Promise<TaskItemResult[]> {
    const taskId = this.nextTaskId++;
    const task = { ...input, taskId } as WorkerTask;
    return new Promise((resolve, reject) => {
      this.queue.push({ task, resolve, reject });
      this.drain();
    });
  }

  private drain(): void {
    while (this.idleWorkers.length > 0 && this.queue.length > 0) {
      const worker = this.idleWorkers.pop()!;
      const next = this.queue.shift()!;
      this.inflight.set(next.task.taskId, {
        worker,
        resolve: next.resolve,
        reject: next.reject,
      });
      worker.postMessage(next.task);
    }
  }

  async close(): Promise<void> {
    this.closed = true;
    await Promise.all(this.workers.map((w) => w.terminate()));
  }
}
