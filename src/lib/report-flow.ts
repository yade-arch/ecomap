// State that must survive the whole report flow (warning -> "report anyway" -> severity question -> send).
export interface ReportFlow {
  /** true once the person chose "report anyway"; sent with every request of this report. */
  readonly allowDuplicateLocation: boolean;
  allowDuplicate(): void;
  /** Starts a send. false = one is already running (double tap): do nothing. */
  begin(): boolean;
  /** The request came back (whatever the answer). */
  end(): void;
  /** The report was saved, or the person gave up: the next report is warned again. */
  reset(): void;
}

export function createReportFlow(): ReportFlow {
  let allow = false;
  let inFlight = false;
  return {
    get allowDuplicateLocation() {
      return allow;
    },
    allowDuplicate() {
      allow = true;
    },
    begin() {
      if (inFlight) return false;
      inFlight = true;
      return true;
    },
    end() {
      inFlight = false;
    },
    reset() {
      allow = false;
    },
  };
}
