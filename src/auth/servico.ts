import { baseRetorno, recuperacao, supabase } from '../services/supabase/cliente';
import { destinoEmail } from './retorno';
import { metadadosAdotante, type Cadastro } from './formulario';

export async function cadastrar(dados: Cadastro) {
  return criarConta(dados.email, dados.senha, metadadosAdotante(dados));
}

export async function criarConta(email: string, senha: string, metadados: Record<string, unknown>) {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(), password: senha,
    options: { data: metadados, emailRedirectTo: destinoEmail(baseRetorno, 'confirmar') },
  });
  if (error) throw error;
  return data.session;
}

export async function entrar(email: string, senha: string) {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha });
  if (error) throw error;
}

export async function recuperarSenha(email: string) {
  const { error } = await recuperacao.auth.resetPasswordForEmail(email.trim(), { redirectTo: destinoEmail(baseRetorno, 'recuperar') });
  if (error) throw error;
}

export async function sair() {
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) throw error;
}

export function mensagemErro(erro: unknown) {
  const detalhe = erro as { code?: string; status?: number } | null;
  if (detalhe?.status === 429) return 'Muitas tentativas. Aguarde alguns minutos antes de tentar novamente.';
  const mensagens: Record<string, string> = {
    invalid_credentials: 'E-mail ou senha incorretos.',
    email_not_confirmed: 'Confirme o e-mail de cadastro antes de entrar.',
    weak_password: 'Escolha uma senha mais forte.',
    same_password: 'Escolha uma senha diferente da atual.',
    user_already_exists: 'Já existe uma conta com este e-mail. Entre ou recupere sua senha.',
    email_address_invalid: 'Confira o endereço de e-mail informado.',
    otp_expired: 'O link expirou. Solicite outro e-mail.',
  };
  return mensagens[detalhe?.code || ''] || 'Não foi possível concluir. Confira sua conexão e tente novamente.';
}
