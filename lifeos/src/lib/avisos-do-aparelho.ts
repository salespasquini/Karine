import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';

import type { Aviso } from '@/domain/avisos';

/** O iOS guarda no máximo 64 lembretes por app; a folga evita que ele descarte algum sem avisar. */
export const LIMITE = 60;
export const disponivel = true;
Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });

const permitido = (p: Notifications.NotificationPermissionsStatus) => p.granted || p.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
export type Permissao = 'sim' | 'nao' | 'perguntar';
export async function permissao(): Promise<Permissao> {
  const p = await Notifications.getPermissionsAsync();
  return permitido(p) ? 'sim' : p.canAskAgain ? 'perguntar' : 'nao';
}
export async function pedirPermissao(): Promise<Permissao> {
  const p = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowBadge: false, allowSound: true } });
  return permitido(p) ? 'sim' : p.canAskAgain ? 'perguntar' : 'nao';
}

/** Deixa agendado exatamente o que está na lista. Só mexe no que mudou. */
export async function agendar(avisos: readonly Aviso[]) {
  const id = (a: Aviso) => `${a.chave}|${a.quando.getTime()}|${a.titulo}|${a.corpo}`;
  const querer = new Map(avisos.slice(0, LIMITE).map((a) => [id(a), a]));
  for (const x of await Notifications.getAllScheduledNotificationsAsync()) {
    if (!querer.delete(x.identifier)) await Notifications.cancelScheduledNotificationAsync(x.identifier);
  }
  for (const [identifier, a] of querer) {
    await Notifications.scheduleNotificationAsync({
      identifier, content: { title: a.titulo, body: a.corpo, sound: 'default', data: { tabela: a.tabela, id: a.id } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: a.quando },
    });
  }
}
export const cancelarTudo = () => Notifications.cancelAllScheduledNotificationsAsync();

/** Endereço deste aparelho para push. Null no simulador ou enquanto o projeto da Expo não estiver ligado. */
export async function enderecoDePush(): Promise<string | null> {
  const projectId = (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)?.projectId ?? Constants.easConfig?.projectId;
  if (!Device.isDevice || !projectId) return null;
  return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
}

type Alvo = { tabela: string; id: string };
const alvo = (r: Notifications.NotificationResponse | null): Alvo | null => {
  const d = r?.notification.request.content.data;
  return typeof d?.tabela === 'string' && typeof d.id === 'string' ? { tabela: d.tabela, id: d.id } : null;
};
/** Chama `abrir` quando a pessoa toca em um aviso, inclusive no que abriu o app. */
export function aoTocar(abrir: (a: Alvo) => void): () => void {
  const primeira = alvo(Notifications.getLastNotificationResponse());
  if (primeira) { Notifications.clearLastNotificationResponse(); abrir(primeira); }
  const s = Notifications.addNotificationResponseReceivedListener((r) => { const a = alvo(r); Notifications.clearLastNotificationResponse(); if (a) abrir(a); });
  return () => s.remove();
}
