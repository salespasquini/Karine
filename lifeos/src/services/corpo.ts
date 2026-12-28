import type { Registro } from './registros';
export type Treino = Registro & { modality: string; starts_at: string; duration_minutes: number | null; exercises: string[]; notes: string | null };
export type Noite = Registro & { slept_at: string; woke_at: string; quality: number | null; notes: string | null };
