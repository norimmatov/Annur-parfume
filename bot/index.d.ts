import type { Express } from 'express';

export interface BotRuntime {
  launch(): Promise<void>;
}

export function attachBot(app: Express): Promise<BotRuntime | null>;
