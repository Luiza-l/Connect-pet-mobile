import 'react-native-url-polyfill/auto';
import { createClient, processLock } from '@supabase/supabase-js';
import { armazenamento } from './armazenamento';
import { projetoPublico } from './projetoPublico';
import { prepararPKCE } from './criptografia';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL || projetoPublico.url;
const chave = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || projetoPublico.chave;
export const baseRetorno = process.env.EXPO_PUBLIC_AUTH_REDIRECT_BASE?.trim() || '';
if (baseRetorno) prepararPKCE();
const prefixo = 'connectpet-' + new URL(url).hostname;
const opcoes = {
  persistSession: true,
  detectSessionInUrl: false,
  flowType: baseRetorno ? 'pkce' as const : 'implicit' as const,
  lock: processLock,
};

export const supabase = createClient(url, chave, {
  auth: { ...opcoes, storageKey: prefixo, storage: armazenamento, autoRefreshToken: true },
});

// O verificador PKCE sobrevive ao fechamento do app. A sessão de recuperação
// fica em memória e nunca substitui a conta que já estava conectada.
const chaveRecuperacao = prefixo + '-recuperacao';
let sessaoTemporaria: string | null = null;
export const recuperacao = createClient(url, chave, {
  auth: {
    ...opcoes,
    storageKey: chaveRecuperacao,
    autoRefreshToken: false,
    storage: {
      getItem: (nome) => nome === chaveRecuperacao ? sessaoTemporaria : armazenamento.getItem(nome),
      setItem: async (nome, valor) => {
        if (nome === chaveRecuperacao) sessaoTemporaria = valor;
        else await armazenamento.setItem(nome, valor);
      },
      removeItem: async (nome) => {
        if (nome === chaveRecuperacao) sessaoTemporaria = null;
        else await armazenamento.removeItem(nome);
      },
    },
  },
});
