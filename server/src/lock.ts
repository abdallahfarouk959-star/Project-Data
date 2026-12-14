/** FIFO read/write lock: reset waits for in-flight API operations and blocks new ones. */
export class DatabaseGate {
  private readers = 0;
  private writer = false;
  private queue: { exclusive: boolean; resolve: (release: () => void) => void }[] = [];

  acquire(exclusive = false): Promise<() => void> {
    return new Promise(resolve => {
      this.queue.push({ exclusive, resolve });
      this.drain();
    });
  }

  private drain() {
    if (this.writer) return;
    while (this.queue.length) {
      const entry = this.queue[0];
      if (entry.exclusive && this.readers) return;
      this.queue.shift();
      if (entry.exclusive) this.writer = true;
      else this.readers++;
      let released = false;
      entry.resolve(() => {
        if (released) return;
        released = true;
        if (entry.exclusive) this.writer = false;
        else this.readers--;
        this.drain();
      });
      if (entry.exclusive) return;
    }
  }
}
export const databaseGate = new DatabaseGate();
