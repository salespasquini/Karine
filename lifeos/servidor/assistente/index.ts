import { atender, type Ambiente } from '../assistente';

declare const Deno: { serve(f: (r: Request) => Promise<Response>): void; env: { toObject(): Record<string, string> } };
Deno.serve((r) => atender(r, Deno.env.toObject() as unknown as Ambiente));
