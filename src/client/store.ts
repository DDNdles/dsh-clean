export interface CleanModalState {
  open: boolean;
  sessionId?: string;
}

type Listener = () => void;

export class CleanModalStore {
  private state: CleanModalState = { open: false };
  private readonly listeners = new Set<Listener>();

  getSnapshot = (): CleanModalState => this.state;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  open(sessionId?: string): void {
    this.state = { open: true, ...(sessionId ? { sessionId } : {}) };
    this.emit();
  }

  close(): void {
    if (!this.state.open) return;
    this.state = { open: false, ...(this.state.sessionId ? { sessionId: this.state.sessionId } : {}) };
    this.emit();
  }

  toggle(sessionId?: string): void {
    if (this.state.open) this.close();
    else this.open(sessionId);
  }

  private emit(): void {
    for (const listener of this.listeners) {
      try {
        listener();
      } catch {
        // Ignore subscriber error
      }
    }
  }
}
