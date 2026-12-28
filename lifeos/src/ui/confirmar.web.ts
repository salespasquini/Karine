/** O React Native Web não tem Alert; no navegador vale a caixa do próprio navegador. */
export async function confirmar(titulo: string, texto: string, _acao: string, _perigo = false): Promise<boolean> {
  return window.confirm(`${titulo}\n\n${texto}`);
}
export function avisarErro(texto: string) {
  window.alert(texto);
}
