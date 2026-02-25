export interface ExecutionPlan {
  buildId: string;
  tasks: Record<string, TaskPlacement>;
}

export interface TaskPlacement {
  primary: "client" | "edge" | "node";
  fallback: ("client" | "edge" | "node")[];
}
