import { atenderAviso, type AmbienteAvisar } from '../avisar-web';

declare const Deno: { serve(f: (r: Request) => Promise<Response>): void; env: { toObject(): Record<string, string> } };
Deno.serve((r) => atenderAviso(r, Deno.env.toObject() as unknown as AmbienteAvisar));
