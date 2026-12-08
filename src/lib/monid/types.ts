// Tipos da API REST do Monid (https://monid.ai/docs/api/overview).
// Compartilhados entre servidor e cliente: não contêm nada sensível.

export interface MonidPrice {
  type: string; // "PER_CALL" | "PER_RESULT" | outros
  amount: { value: number; currency: string };
  flatFee?: { value: number; currency: string };
  notes?: string;
}

export interface DiscoverResult {
  provider: string;
  providerName?: string;
  endpoint: string;
  description: string;
  score: number;
  tags: string[];
  price: MonidPrice;
}

export interface DiscoverResponse {
  results: DiscoverResult[];
  query: string;
  count: number;
}

export interface JsonSchema {
  type?: string | string[];
  description?: string;
  properties?: Record<string, JsonSchema>;
  items?: JsonSchema;
  required?: string[];
  enum?: unknown[];
  default?: unknown;
  minimum?: number;
  maximum?: number;
}

export interface InspectResponse {
  provider: string;
  endpoint: string;
  description?: string;
  input?: {
    body?: JsonSchema;
    bodyType?: "json" | "form" | "multipart";
    [location: string]: unknown;
  };
  price: MonidPrice;
  [key: string]: unknown;
}

export type RunStatus =
  | "READY"
  | "RUNNING"
  | "STOPPING"
  | "COMPLETED"
  | "FAILED"
  | "BLOCKED"
  | "STOPPED"
  | "TIMED_OUT";

export interface RunResponse {
  runId: string;
  provider: string;
  endpoint: string;
  status: RunStatus;
  output?: unknown;
  providerResponse?: { httpStatus?: number; error?: unknown };
  price?: MonidPrice;
  billing?: { calculatedCost?: number; actualCost?: number; reportedCost?: number };
  billedUnits?: number;
  reason?: string;
  createdAt?: string;
  completedAt?: string;
}

export interface MonidError {
  code: number;
  message: string;
}

export const TERMINAL_STATUSES: RunStatus[] = ["COMPLETED", "FAILED", "BLOCKED", "STOPPED", "TIMED_OUT"];
