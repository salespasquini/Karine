import { atenderGoogle, type AmbienteGoogle } from '../google-agenda';

declare const Deno: { serve(f: (r: Request) => Promise<Response>): void; env: { toObject(): Record<string, string> } };
Deno.serve((r) => atenderGoogle(r, Deno.env.toObject() as unknown as AmbienteGoogle));
