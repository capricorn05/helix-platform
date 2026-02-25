export interface Intent {
  type: string;
  data: any;
  timestamp: number;
}

let chronicleEnabled = false;
const events: Intent[] = [];

export function intent(type: string, data: any): void {
  if (!chronicleEnabled) return;
  events.push({
    type,
    data,
    timestamp: Date.now()
  });
}

export function enableChronicle() {
  chronicleEnabled = true;
}

export function getEvents(): Intent[] {
  return [...events];
}

export function clearEvents() {
  events.length = 0;
}
