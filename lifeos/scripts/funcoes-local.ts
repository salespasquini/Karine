// Porta de entrada do servidor de funções local, no papel do roteador do Supabase: /<nome> chama a função <nome>.
declare const Deno: { serve(f: (r: Request) => Promise<Response>): void; env: { toObject(): Record<string, string> } };
declare const EdgeRuntime: { userWorkers: { create(o: object): Promise<{ fetch(r: Request): Promise<Response> }> } };
Deno.serve(async (req) => {
  const nome = new URL(req.url).pathname.split('/')[1] ?? '';
  if (!/^[a-z-]+$/.test(nome)) return new Response(null, { status: 404 });
  try {
    const w = await EdgeRuntime.userWorkers.create({
      servicePath: `/home/deno/functions/${nome}`, memoryLimitMb: 150, workerTimeoutMs: 150_000, noModuleCache: false, importMapPath: null, envVars: Object.entries(Deno.env.toObject()),
    });
    return await w.fetch(req);
  } catch (e) { console.error(e); return new Response(String(e), { status: 500 }); }
});
