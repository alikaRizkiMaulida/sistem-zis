import type { NeonQueryFunction } from '@neondatabase/serverless';

export function isNeonConfigured(): boolean;
export function getDb(): NeonQueryFunction<false, false>;
export const sql: NeonQueryFunction<false, false>;
