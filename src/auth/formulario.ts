import { capitalizarNomeProprio, formatCPF, formatPhone, isValidBirthDate, isValidCPF, isValidEmail, isValidPhone, validateFullName, validateSocialProfile } from './regrasCadastro.ts';

export const cadastroInicial = {
  nome: '', nascimento: '', cpf: '', telefone: '', profissao: '', redeSocial: '', email: '', senha: '', confirmacao: '',
};
export type Cadastro = typeof cadastroInicial;

export function formatarNascimento(texto: string) {
  const digitos = texto.replace(/\D/g, '').slice(0, 8);
  return [digitos.slice(0, 2), digitos.slice(2, 4), digitos.slice(4)].filter(Boolean).join('/');
}

function dataISO(texto: string) {
  const [dia, mes, ano] = texto.split('/');
  return ano + '-' + mes + '-' + dia;
}

export function validarNascimento(texto: string) {
  const iso = dataISO(texto);
  const data = new Date(iso + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || Number.isNaN(data.getTime()) || data.toISOString().slice(0, 10) !== iso) {
    return { erro: 'Informe uma data de nascimento válida em DD/MM/AAAA.' };
  }
  const idade = isValidBirthDate(iso);
  return idade.valid ? { iso } : { erro: idade.error };
}

export function validarSenha(senha: string, confirmacao: string) {
  if (senha.length < 6 || senha.length > 64) return 'Use uma senha de 6 a 64 caracteres.';
  if (confirmacao !== senha) return 'As senhas precisam ser iguais.';
  return '';
}

export function validarCadastro(dados: Cadastro) {
  const nome = validateFullName(dados.nome);
  if (!nome.valid) return nome.error;
  const nascimento = validarNascimento(dados.nascimento);
  if (nascimento.erro) return nascimento.erro;
  if (!isValidCPF(dados.cpf)) return 'Confira os 11 dígitos do CPF.';
  if (!isValidPhone(dados.telefone)) return 'Informe um telefone válido com DDD.';
  if (dados.profissao.trim().length < 2) return 'Informe sua profissão ou ocupação.';
  const rede = validateSocialProfile(dados.redeSocial);
  if (!rede.valid) return rede.error;
  if (!isValidEmail(dados.email)) return 'Informe um e-mail válido.';
  return validarSenha(dados.senha, dados.confirmacao);
}

export function metadadosAdotante(dados: Cadastro) {
  return {
    role: 'adopter', name: capitalizarNomeProprio(dados.nome), birthDate: dataISO(dados.nascimento),
    cpf: formatCPF(dados.cpf), primaryPhone: formatPhone(dados.telefone),
    profession: capitalizarNomeProprio(dados.profissao), socialMedia: dados.redeSocial.trim() || undefined,
  };
}
