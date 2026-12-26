// Notificações nativas: só no app iOS (Capacitor). Na versão web nada disto é carregado.
import { upcoming } from './engine/reminders.js';
import { hairUpcoming } from './hair/reminders.js';
export const isNative = () => !!window.Capacitor?.isNativePlatform?.();
const plugin = async () => (await import('@capacitor/local-notifications'));

export async function nativePermission(request) {
  const { LocalNotifications: L } = await plugin();
  return (await (request ? L.requestPermissions() : L.checkPermissions())).display;
}
let busy = Promise.resolve();
export function syncNative(env) {
  if (!isNative()) return;
  busy = busy.then(async () => {
    const { LocalNotifications: L } = await plugin();
    if ((await L.checkPermissions()).display !== 'granted') return;
    const old = (await L.getPending()).notifications;
    if (old.length) await L.cancel({ notifications: old.map(({ id }) => ({ id })) });
    const list = upcoming(new Date(), { ...env, extra: hairUpcoming(new Date(), env.hair) });
    if (list.length) await L.schedule({ notifications: list.map((n, i) => ({ id: i + 1, title: n.title, body: n.body, schedule: { at: n.at } })) });
  }).catch((e) => console.error('notificações', e));
}
