export type Finalidade = 'confirmar' | 'recuperar';
export const site = 'https://connect-pet-app.vercel.app';

export function destinoEmail(base: string, finalidade: Finalidade) {
  if (base) return base.replace(/\/+$/, '') + '/' + finalidade;
  return site + (finalidade === 'recuperar' ? '/redefinir-senha' : '/login');
}

export function identificarRetorno(endereco: string, base: string) {
  if (!base) return null;
  try {
    const url = new URL(endereco);
    const parametros = new URLSearchParams(url.search);
    const fragmento = new URLSearchParams(url.hash.slice(1));
    url.search = '';
    url.hash = '';
    for (const finalidade of ['confirmar', 'recuperar'] as const) {
      if (url.href !== new URL(destinoEmail(base, finalidade)).href) continue;
      return {
        finalidade,
        codigo: parametros.get('code'),
        fluxo: parametros.get('sb_flow_id') || undefined,
        invalido: parametros.has('error') || fragmento.has('error') || !parametros.get('code'),
      };
    }
  } catch { /* URLs de outras telas não participam da autenticação. */ }
  return null;
}
