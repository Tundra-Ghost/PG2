/**
 * Holds seat actions (moves, picks, chat) until this connection has its seat back (#368).
 *
 * After a dropped connection, socket.io sends anything emitted while offline the moment it
 * reconnects, before our room:join runs. The server then answers "Join a room first." Actions
 * wait here instead and go out once the rejoin is acknowledged, so a reconnect is silent.
 */
export class SeatGate {
  private seated = false;
  private queue: (() => void)[] = [];

  /** Runs `send` now if this connection holds its seat; otherwise once it does. */
  run(send: () => void, expectingSeat: boolean): void {
    // With no seat on its way, the server's own answer is the right one.
    if (this.seated || !expectingSeat) send();
    else this.queue.push(send);
  }

  /** The server confirmed the seat on this connection. */
  seat(): void {
    this.seated = true;
    const waiting = this.queue.splice(0);
    for (const send of waiting) send();
  }

  /** The connection dropped, or the seat was let go. */
  unseat(): void {
    this.seated = false;
  }

  /** The seat is gone for good: nothing waiting can be sent. */
  drop(): void {
    this.seated = false;
    this.queue = [];
  }

  get waiting(): number {
    return this.queue.length;
  }
}
