import { useState } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { validarSenha } from '../auth/formulario';
import { capitalizarNomeProprio, formatCNPJ, formatCPF, formatPhone, isValidCNPJ, isValidCPF, isValidEmail, isValidPhone,
  validateFullName, validateOrganizationName } from '../auth/regrasCadastro';
import { criarConta } from '../auth/servico';
import { Aviso, Campo, PaginaConta, useEnvio, type RotasAuth } from '../auth/telas';
import { Botao, Texto } from '../interface';
import { GrupoOpcoes } from '../telas';
import { validarLocalidadeIbge } from './localidadesIbge';

const inicial = { nome: '', documento: '', telefone: '', cidade: '', estado: '', bairro: '', email: '', senha: '', confirmacao: '' };
type TipoGuardiao = 'individual' | 'ngo';

export default function CadastroGuardiao({ navigation }: NativeStackScreenProps<RotasAuth, 'CadastroGuardiao'>) {
  const [dados, editar] = useState(inicial);
  const [tipo, definirTipo] = useState<TipoGuardiao>('individual');
  const [erroLocalidade, definirErroLocalidade] = useState('');
  const envio = useEnvio();
  const ong = tipo === 'ngo';

  function campo(chave: keyof typeof dados, formatar?: (valor: string) => string) {
    return {
      value: dados[chave], editable: !envio.ocupado,
      onChangeText: (valor: string) => editar(atual => ({ ...atual, [chave]: formatar ? formatar(valor) : valor })),
    };
  }

  function enviar() {
    definirErroLocalidade('');
    const nome = capitalizarNomeProprio(dados.nome);
    const erroNome = ong ? validateOrganizationName(nome).error : validateFullName(nome).error;
    const documentoValido = ong ? isValidCNPJ(dados.documento) : isValidCPF(dados.documento);
    const erro = erroNome || (!documentoValido ? (ong ? 'Confira o CNPJ da organização.' : 'Confira o CPF informado.') : '') ||
      (!isValidPhone(dados.telefone) ? 'Informe um telefone com DDD.' : '') ||
      (!isValidEmail(dados.email) ? 'Informe um e-mail válido.' : '') || validarSenha(dados.senha, dados.confirmacao);

    void envio.executar(async () => {
      const localidade = await validarLocalidadeIbge(dados.estado, dados.cidade);
      if (!localidade.valida) { definirErroLocalidade(localidade.erro); return; }
      const sessao = await criarConta(dados.email, dados.senha, {
        role: 'guardian', guardianType: tipo, name: nome, document: dados.documento,
        primaryPhone: dados.telefone, city: localidade.cidade, state: localidade.estado,
        neighborhood: ong ? dados.bairro.trim() : '',
      });
      if (!sessao) navigation.replace('ConferirEmail', { email: dados.email.trim(), finalidade: 'cadastro' });
    }, erro);
  }

  return <PaginaConta titulo="Criar conta de responsável" descricao="Publique animais para adoção e acompanhe os interessados pelo painel.">
    <GrupoOpcoes titulo="Tipo de conta" valor={tipo} opcoes={ [['individual', 'Doador individual'], ['ngo', 'ONG']] }
      escolher={valor => { if (!envio.ocupado && valor !== tipo) { definirTipo(valor); editar(atual => ({ ...atual, documento: '' })); } }} />
    <Campo rotulo={ong ? 'Nome da organização' : 'Nome completo'} autoCapitalize="words" {...campo('nome')} />
    <Campo rotulo={ong ? 'CNPJ' : 'CPF'} keyboardType="number-pad" {...campo('documento', ong ? formatCNPJ : formatCPF)} />
    <Campo rotulo="Telefone com DDD" keyboardType="phone-pad" {...campo('telefone', formatPhone)} />
    <Campo rotulo="Cidade" autoCapitalize="words" {...campo('cidade')} />
    <Campo rotulo="Estado (UF)" autoCapitalize="characters" placeholder="SP" {...campo('estado', valor => valor.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2))} />
    {ong && <Campo rotulo="Bairro (opcional)" {...campo('bairro')} />}
    <Campo rotulo="E-mail" autoComplete="email" keyboardType="email-address" {...campo('email')} />
    <Texto>Os anúncios usam a cidade, o estado e os dados de contato do perfil.</Texto>
    <Campo rotulo="Senha" secureTextEntry autoComplete="new-password" {...campo('senha')} />
    <Campo rotulo="Confirmar senha" secureTextEntry autoComplete="new-password" {...campo('confirmacao')} onSubmitEditing={enviar} />
    <Aviso texto={envio.erro || erroLocalidade} />
    <Botao rotulo={envio.ocupado ? 'Criando conta…' : 'Criar conta'} acao={enviar} desativado={envio.ocupado} />
    <Botao rotulo="Voltar ao login" secundario acao={navigation.goBack} desativado={envio.ocupado} />
  </PaginaConta>;
}
