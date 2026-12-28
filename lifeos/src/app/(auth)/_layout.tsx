import { Stack } from 'expo-router';

export const unstable_settings = { initialRouteName: 'entrar' };

export default function LayoutEntrada() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="entrar" />
      <Stack.Screen name="criar-conta" />
      <Stack.Screen name="recuperar" />
    </Stack>
  );
}
