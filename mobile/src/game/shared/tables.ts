import type { Database } from '../../../../src/types/database';

/** The names the copied files expect. */
export type Tables<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Row'];
export interface ScreenPoint { x: number; y: number }
