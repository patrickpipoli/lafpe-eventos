/**
 * Turns raw Firebase/Firestore errors into short, actionable PT-BR messages.
 * Avoids showing "Missing or insufficient permissions." to organizers.
 */
export function friendlyFirestoreError(err: unknown, fallback: string): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : ''
  const message = err instanceof Error ? err.message : ''

  if (code === 'permission-denied' || /insufficient permissions/i.test(message)) {
    return 'Sem permissão para salvar: sua conta não está liberada como administradora. Saia e entre de novo; se continuar, peça a liberação ao responsável da LAFPE.'
  }
  if (code === 'unauthenticated') {
    return 'Sua sessão expirou. Entre novamente para continuar salvando.'
  }
  if (code === 'unavailable' || /offline/i.test(message)) {
    return 'Sem conexão com a nuvem agora. Confira a internet e tente salvar de novo.'
  }
  if (code === 'resource-exhausted') {
    return 'Muitas gravações em sequência. Aguarde alguns segundos e tente de novo.'
  }
  return message || fallback
}
