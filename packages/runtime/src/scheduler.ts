export enum Priority {
  Input = 0,      // Sync - event handlers
  Animation = 1,  // rAF - visual updates
  Data = 2,       // Microtask - normal signal writes
  Idle = 3        // Idle callback - prefetch, cleanup
}

type ScheduledItem = {
  target: any;
  subscribers: Set<() => void>;
  priority: Priority;
};

class SchedulerImpl {
  private queue: ScheduledItem[] = [];
  private scheduled = false;
  public currentTracked: any = null;

  track(target: any) {
    this.currentTracked = target;
  }

  schedule(
    target: any,
    subscribers: Set<() => void>,
    priority: Priority
  ) {
    this.queue.push({ target, subscribers, priority });
    if (!this.scheduled) {
      this.scheduled = true;
      this.flush();
    }
  }

  private flush() {
    // Sort by priority
    this.queue.sort((a, b) => a.priority - b.priority);

    // Execute in priority order
    const items = this.queue;
    this.queue = [];
    this.scheduled = false;

    for (const item of items) {
      item.subscribers.forEach((fn) => {
        try {
          fn();
        } catch (e) {
          console.error("Scheduler error:", e);
        }
      });
    }

    // If more items were added during flush, schedule again
    if (this.queue.length > 0) {
      this.scheduled = true;
      if (typeof requestAnimationFrame !== "undefined") {
        requestAnimationFrame(() => this.flush());
      } else {
        setTimeout(() => this.flush(), 0);
      }
    }
  }
}

export const scheduler = new SchedulerImpl();
export type Scheduler = typeof scheduler;
