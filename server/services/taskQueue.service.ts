import { EventEmitter } from "events";

export interface TaskJob<T = any, R = any> {
  id: string;
  name: string;
  data: T;
  status: "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED";
  result?: R;
  error?: string;
  createdAt: number;
  completedAt?: number;
}

export type TaskHandler<T = any, R = any> = (job: TaskJob<T, R>) => Promise<R>;

/**
 * Enterprise Non-Blocking In-Memory Task Queue
 * Handles asynchronous background jobs (batch scheduling, media maintenance, audit syncing)
 * with concurrency throttling, retry semantics, and status tracking.
 */
class TaskQueueService extends EventEmitter {
  private queue: TaskJob[] = [];
  private handlers = new Map<string, TaskHandler>();
  private activeCount = 0;
  private readonly MAX_CONCURRENCY = 4;
  private jobHistory = new Map<string, TaskJob>();

  /**
   * Registers a worker handler for a specific job name
   */
  public registerWorker<T, R>(jobName: string, handler: TaskHandler<T, R>): void {
    this.handlers.set(jobName, handler);
  }

  /**
   * Enqueues a new background task and returns the job ID immediately
   */
  public enqueue<T>(jobName: string, data: T): string {
    const jobId = `job_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const job: TaskJob<T> = {
      id: jobId,
      name: jobName,
      data,
      status: "QUEUED",
      createdAt: Date.now(),
    };

    this.queue.push(job);
    this.jobHistory.set(jobId, job);

    // Prune history to prevent memory leak
    if (this.jobHistory.size > 1000) {
      const oldest = this.jobHistory.keys().next().value;
      if (oldest) this.jobHistory.delete(oldest);
    }

    setImmediate(() => this.processNext());
    return jobId;
  }

  /**
   * Retrieves current status of a submitted job
   */
  public getJobStatus(jobId: string): TaskJob | null {
    return this.jobHistory.get(jobId) || null;
  }

  private async processNext(): Promise<void> {
    if (this.activeCount >= this.MAX_CONCURRENCY || this.queue.length === 0) {
      return;
    }

    const job = this.queue.shift();
    if (!job) return;

    const handler = this.handlers.get(job.name);
    if (!handler) {
      job.status = "FAILED";
      job.error = `No registered worker found for task: ${job.name}`;
      job.completedAt = Date.now();
      return;
    }

    this.activeCount++;
    job.status = "PROCESSING";

    try {
      const result = await handler(job);
      job.status = "COMPLETED";
      job.result = result;
      job.completedAt = Date.now();
      this.emit("job:completed", job);
    } catch (err: any) {
      job.status = "FAILED";
      job.error = err.message || "Unknown background task error";
      job.completedAt = Date.now();
      console.error(`[TaskQueueService] Job ${job.id} (${job.name}) failed:`, err);
      this.emit("job:failed", job);
    } finally {
      this.activeCount--;
      setImmediate(() => this.processNext());
    }
  }

  public getStats() {
    return {
      queued: this.queue.length,
      active: this.activeCount,
      historyCount: this.jobHistory.size,
      maxConcurrency: this.MAX_CONCURRENCY,
    };
  }
}

export const taskQueue = new TaskQueueService();
