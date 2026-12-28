import { TabList, Tabs, TabSlot, TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import type { ComponentProps } from 'react';
import { Pressable } from 'react-native';

import { Icone, Texto } from '@/ui/componentes';
import { useTema } from '@/ui/tema';

const abas = [
  ['index', '/', 'Início', 'home'], ['agenda', '/agenda', 'Agenda', 'calendar_month'],
  ['assistente', '/assistente', 'Assistente', 'chat_bubble'], ['organizacao', '/organizacao', 'Organização', 'grid_view'],
  ['perfil', '/perfil', 'Perfil', 'person'],
] as const;

/** Equivalente da barra do iOS, usado só no navegador durante o desenvolvimento. */
export default function Abas() {
  const { cores } = useTema();
  return (
    <Tabs>
      <TabSlot style={{ flex: 1 }} />
      <TabList style={{ position: 'absolute', bottom: 0, width: '100%', backgroundColor: cores.superficie, borderTopWidth: 1, borderColor: cores.linha }}>
        {abas.map(([nome, href, titulo, icone]) => (
          <TabTrigger key={nome} name={nome} href={href} asChild>
            <Aba titulo={titulo} icone={icone} />
          </TabTrigger>
        ))}
      </TabList>
    </Tabs>
  );
}

type AbaProps = Omit<TabTriggerSlotProps, 'ref'> & Pick<ComponentProps<typeof Pressable>, 'ref'> & { titulo: string; icone: (typeof abas)[number][3] };
function Aba({ titulo, icone, isFocused, ...props }: AbaProps) {
  const { cores } = useTema();
  const cor = isFocused ? cores.foco : cores.suave;
  return (
    <Pressable {...props} accessibilityRole="tab" aria-selected={isFocused} style={{ flex: 1, alignItems: 'center', gap: 2, paddingTop: 8, paddingBottom: 14 }}>
      <Icone nome={{ web: icone }} cor={cor} />
      <Texto v="nota" cor={cor} style={{ fontSize: 11, lineHeight: 14 }}>{titulo}</Texto>
    </Pressable>
  );
}
