export interface ChronicleEvent {
  t: number;
  type: string;
  data: any;
}

export interface Chronicle {
  v: number;
  buildId: string;
  seed?: {
    time: number;
    rand: string;
  };
  events: ChronicleEvent[];
}

export function createChronicle(
  buildId: string,
  events: ChronicleEvent[],
  seed?: Chronicle["seed"]
): Chronicle {
  return {
    v: 1,
    buildId,
    seed,
    events
  };
}
