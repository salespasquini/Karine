import { Alert } from 'react-native';

export function confirmar(titulo: string, texto: string, acao: string, perigo = false): Promise<boolean> {
  return new Promise((ok) => {
    Alert.alert(titulo, texto, [
      { text: 'Cancelar', style: 'cancel', onPress: () => ok(false) },
      { text: acao, style: perigo ? 'destructive' : 'default', onPress: () => ok(true) },
    ]);
  });
}

export function avisarErro(texto: string) {
  Alert.alert('Não deu certo', texto);
}
