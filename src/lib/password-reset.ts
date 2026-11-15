/**
 * Helpers for the "forgot password" flow.
 *
 * The redirect address is always built from the current origin so the same
 * code works on the preview, the published app and the custom domain.
 */

/** Where the recovery e-mail link should land. */
export function resetRedirectUrl(origin: string): string {
  return `${origin.replace(/\/+$/, "")}/reset-password`;
}

/**
 * True when the browser was returned from a password-recovery link.
 *
 * supabase-js delivers the token in the hash (implicit) or an authorization
 * code in the hash/query (PKCE), so both shapes count as a recovery visit.
 */
export function isRecoveryVisit(hash: string, search: string): boolean {
  const fragment = hash.startsWith("#") ? hash.slice(1) : hash;
  const query = search.startsWith("?") ? search.slice(1) : search;
  const params = new URLSearchParams(fragment || query);
  if (params.get("type") === "recovery") return true;
  for (const source of [fragment, query]) {
    if (!source) continue;
    for (const pair of source.split("&")) {
      if (pair.split("=")[0] === "code") return true;
    }
  }
  return false;
}

/** Client-side rules for the new password before it reaches the server. */
export function senhaInvalida(senha: string, confirmacao: string): string | null {
  if (senha.length < 6) return "A senha precisa ter pelo menos 6 caracteres.";
  if (senha !== confirmacao) return "As senhas não coincidem.";
  return null;
}
