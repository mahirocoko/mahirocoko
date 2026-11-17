export const HOLD_MS = 10_000;
export const ENTER_MS = 320;
export const EXIT_MS = 220;

// The app advances presentation time only while the document is visible.
export class Presentation {
  constructor(users) {
    this.users = [...users];
    this.queue = [];
    this.batch = [];
    this.current = null;
    this.elapsed = 0;
    this.phase = "idle";
    this.phaseElapsed = 0;
    this.fromRail = true;
    this.exitToRail = false;
    this.distance = 0;
    this.completed = [];
    this.reducedMotion = false;
  }

  submit(user) {
    if (
      [...this.users, ...this.queue, this.current].some(
        (u) => u?.id === user.id,
      )
    )
      return;
    // A continuous queue keeps its completed story segments until it drains.
    this.batch.push(user.id);
    this.queue.push(user);
    this.next();
  }

  next(fromRail = true) {
    if (!this.current && this.queue.length) {
      this.current = this.queue.shift();
      this.elapsed = 0;
      this.phaseElapsed = 0;
      this.fromRail = fromRail;
      this.phase = this.reducedMotion ? "hold" : "enter";
    }
  }

  finish() {
    this.users.push(this.current);
    this.completed.push(this.current.id);
    this.current = null;
    this.elapsed = 0;
    this.phaseElapsed = 0;
    this.phase = "idle";
    // Finish the chosen exit path even if a submission arrived mid-exit.
    // A rail-bound exit reaches a transparent matte, so its successor must
    // establish that matte again before revealing the next photo.
    this.next(this.exitToRail);
    if (!this.current) this.batch = [];
  }

  setReducedMotion(value) {
    this.reducedMotion = value;
    if (!value) return;
    if (this.phase === "enter") {
      this.phase = "hold";
      this.phaseElapsed = 0;
    } else if (this.phase === "exit") this.finish();
  }

  advance(ms) {
    if (ms <= 0) return;
    if (this.current) {
      if (this.phase === "hold") {
        this.elapsed = Math.min(HOLD_MS, this.elapsed + ms);
        if (this.elapsed === HOLD_MS) {
          this.exitToRail = !this.queue.length;
          if (this.reducedMotion) this.finish();
          else {
            this.phase = "exit";
            this.phaseElapsed = 0;
          }
        }
      } else {
        this.phaseElapsed += ms;
        const duration = this.phase === "enter" ? ENTER_MS : EXIT_MS;
        if (this.phaseElapsed >= duration) {
          if (this.phase === "exit") this.finish();
          else {
            this.phase = "hold";
            this.phaseElapsed = 0;
          }
        }
      }
      // Advance at most one phase per displayed frame. Overshoot cannot spend
      // a hold before its fully settled state (or the next user) is rendered.
    } else if (!this.reducedMotion) this.distance += ms * 0.032;
  }
}
