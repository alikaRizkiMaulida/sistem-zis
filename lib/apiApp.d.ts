import type { Express } from 'express';

export function ensureNeonReady(): Promise<void>;
export function createApiApp(): Express;
