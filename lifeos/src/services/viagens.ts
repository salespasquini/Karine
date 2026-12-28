import type { Dia } from '@/domain/calendario';
import type { Registro } from './registros';
export type Viagem = Registro & { destination: string; starts_on: Dia | null; ends_on: Dia | null; lodging: string | null; transport: string | null; notes: string | null; budget_cents: number | null };
export type ItemDeViagem = Registro & { trip_id: string; kind: 'booking' | 'itinerary' | 'document' | 'packing'; title: string; starts_at: string | null; location: string | null; details: string | null; amount_cents: number };
