import { useCallback, useEffect, useState } from 'react';
import { AppState, BackHandler, Keyboard, StyleSheet, View } from 'react-native';
import { sair } from '../auth/servico';
import { Aviso, Campo, PaginaConta, useEnvio } from '../auth/telas';
import { especies, estados } from '../catalogo';
import { useConsulta } from '../consulta';
import { Botao, BotaoIcone, FotoPet, Texto, Titulo, usarTema } from '../interface';
import { CapaInicio, GuiaInicio } from '../inicio';
import { AcaoPerfil, ConfiguracoesPerfil, IdentidadePerfil } from '../perfilMobile';
import { CaixaConversas, TelaChat, type Chat } from '../mensagens';
import type { Perfil } from '../navigation/Raiz';
import { ConteudoAba, EstruturaAbas } from '../navigation/EstruturaAbas';
import { supabase } from '../services/supabase/cliente';
import { EstadoConsulta, TelaSobreposta } from '../telas';
import { CandidaturasRecebidas, RevisarCandidatura } from './Candidaturas';
import FormularioPet from './FormularioPet';
import { validarLocalidadeIbge } from './localidadesIbge';
import { ErroPainel, excluirAnuncio, listarAnuncios, obterGuardiao, type Anuncio, type Guardiao } from './pets';

const abas = [
  ['Início', 'home-outline'], ['Anúncios', 'paw-outline'], ['Candidaturas', 'clipboard-text-outline'],
  ['Conversas', 'message-outline'], ['Perfil', 'account-circle-outline'],
] as const;
type Aba = typeof abas[number][0];
type Tela = { tipo: 'localidade' } |
  { tipo: 'formulario'; anuncio?: Anuncio } | { tipo: 'excluir'; anuncio: Anuncio } |
  { tipo: 'candidatura'; id: string } | { tipo: 'chat'; chat: Chat };
const tamanho = 12;

function EditarLocalidade({ guardiao, fechar, concluir, informarEnvio }: {
  guardiao: Guardiao; fechar: () => void; concluir: () => Promise<void>; informarEnvio: (ocupado: boolean) => void;
}) {
  const [cidade, definirCidade] = useState(guardiao.city || '');
  const [estado, definirEstado] = useState(guardiao.state || '');
  const [erro, definirErro] = useState('');
  const envio = useEnvio();
  useEffect(() => {
    informarEnvio(envio.ocupado);
    return () => informarEnvio(false);
  }, [envio.ocupado, informarEnvio]);
  function salvar() {
    definirErro('');
    void envio.executar(async () => {
      const localidade = await validarLocalidadeIbge(estado, cidade);
      if (!localidade.valida) { definirErro(localidade.erro); return; }
      const { data, error } = await supabase.from('profiles').update({ city: localidade.cidade, state: localidade.estado })
        .eq('id', guardiao.id).eq('role', 'guardian').select('id').single();
      if (error || !data) throw error || new Error();
      await concluir();
    });
  }
  return <PaginaConta titulo="Localidade do perfil" descricao="A cidade e o estado aparecem nos seus anúncios.">
    <Campo rotulo="Cidade" value={cidade} onChangeText={definirCidade} autoCapitalize="words" editable={!envio.ocupado} />
    <Campo rotulo="Estado (UF)" value={estado} onChangeText={valor => definirEstado(valor.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2))}
      editable={!envio.ocupado} />
    <Aviso texto={erro || envio.erro} />
    <Botao rotulo={envio.ocupado ? 'Salvando…' : 'Salvar localidade'} acao={salvar} desativado={envio.ocupado} />
    <Botao rotulo="Voltar ao perfil" secundario acao={fechar} desativado={envio.ocupado} />
  </PaginaConta>;
}

function LinhaAnuncio({ anuncio, editar, excluir }: { anuncio: Anuncio; editar?: () => void; excluir?: () => void }) {
  const tema = usarTema();
  return <View style={[estilos.anuncio, { backgroundColor: tema.superficie, borderColor: tema.borda }]}>
    <FotoPet emLista foto={anuncio.photos?.[0]} style={estilos.foto} />
    <View style={estilos.dadosAnuncio}>
      <Texto tipo="enfase">{anuncio.name}</Texto>
      <Texto style={{ color: tema.secundario }}>{especies[anuncio.species]}</Texto>
      <Texto style={{ color: tema.primario }}>{estados[anuncio.status]}</Texto>
    </View>
    {(editar || excluir) && <View style={estilos.acoesAnuncio}>
      {editar && <BotaoIcone icone="pencil-outline" rotulo={'Editar ' + anuncio.name} acao={editar} fundo={tema.suave} cor={tema.primario} />}
      {excluir && <BotaoIcone icone="trash-can-outline" rotulo={'Excluir ' + anuncio.name} acao={excluir} fundo={tema.fundo} cor={tema.secundario} />}
    </View>}
  </View>;
}

export default function PainelGuardiao({ conta }: { conta: Perfil }) {
  const [aba, definirAba] = useState<Aba>('Início');
  const [tela, ir] = useState<Tela>();
  const [aviso, definirAviso] = useState('');
  const [limite, definirLimite] = useState(tamanho);
  const [revisao, definirRevisao] = useState(0);
  const perfil = useConsulta(useCallback(() => obterGuardiao(conta.id), [conta.id]));
  const anuncios = useConsulta(useCallback(() => listarAnuncios(conta.id, limite), [conta.id, limite]));
  const envio = useEnvio();
  const guardiao = perfil.dados;
  const [salvando, definirSalvando] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    function recarregar() {
      clearTimeout(timer);
      timer = setTimeout(() => void anuncios.atualizar(), 250);
    }
    const canal = supabase.channel('gestao-mobile-' + conta.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'pets', filter: 'guardian_id=eq.' + conta.id }, recarregar)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'pets', filter: 'guardian_id=eq.' + conta.id }, recarregar)
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'pets' }, recarregar)
      .subscribe(status => { if (status === 'SUBSCRIBED') recarregar(); });
    const evento = AppState.addEventListener('change', status => {
      if (status === 'active') {
        recarregar();
        void perfil.atualizar();
      }
    });
    return () => {
      evento.remove();
      clearTimeout(timer);
      void supabase.removeChannel(canal);
    };
  }, [conta.id, anuncios.atualizar, perfil.atualizar]);

  useEffect(() => {
    if (tela || aba === 'Início') return;
    const evento = BackHandler.addEventListener('hardwareBackPress', () => {
      Keyboard.dismiss();
      definirAviso('');
      definirAba('Início');
      return true;
    });
    return () => evento.remove();
  }, [aba, tela]);

  function selecionarAba(destino: Aba) {
    if (aba === destino) return;
    Keyboard.dismiss();
    definirAviso('');
    definirAba(destino);
  }

  function fecharTela() {
    if (tela?.tipo === 'chat' && tela.chat.tipo === 'candidatura') {
      ir({ tipo: 'candidatura', id: tela.chat.id });
      return;
    }
    if (tela?.tipo === 'candidatura') definirRevisao(valor => valor + 1);
    ir(undefined);
  }

  function concluir(mensagem: string, destino: Aba) {
    definirAviso(mensagem);
    definirAba(destino);
    ir(undefined);
    void anuncios.atualizar();
  }

  const localidadeCompleta = !!guardiao?.city?.trim() && !!guardiao?.state?.trim();
  const lista = anuncios.dados?.slice(0, limite);
  const titulo = aba === 'Início' ? 'Olá, ' + (guardiao?.name || conta.name).trim().split(/\s+/)[0]
    : aba === 'Anúncios' ? 'Meus anúncios' : aba === 'Perfil' ? 'Meu perfil' : aba;
  const faltaLocal = !!guardiao && !localidadeCompleta;
  const publicar = () => ir(faltaLocal ? { tipo: 'localidade' } : { tipo: 'formulario' });
  const rotuloPublicar = faltaLocal ? 'Completar localidade' : 'Adicionar pet';
  const estadoAnuncios = <EstadoConsulta {...anuncios} ocupado={anuncios.ocupado && !anuncios.dados}
    vazio={lista?.length === 0 ? 'Seu primeiro anúncio aparecerá aqui após a publicação.' : undefined} />;

  return <EstruturaAbas abas={abas} ativa={aba} selecionar={selecionarAba}>
    <ConteudoAba key={aba}>
      <Titulo style={estilos.titulo}>{titulo}</Titulo>
      <Aviso texto={aviso || (aba === 'Perfil' ? envio.erro : '')} />
      {(aba === 'Início' || aba === 'Anúncios' || aba === 'Perfil') && !guardiao && <EstadoConsulta {...perfil} />}
      {aba === 'Início' && <>
        <CapaInicio guardiao rotulo={rotuloPublicar} acao={publicar} desativado={!guardiao} />
        {faltaLocal && <Texto>Preencha a cidade e o estado do perfil para publicar.</Texto>}
        <GuiaInicio guardiao />
      </>}
      {aba === 'Anúncios' && <>
        <Botao rotulo={rotuloPublicar} icone={faltaLocal ? 'map-marker-outline' : 'plus'} acao={publicar} desativado={!guardiao} />
        {estadoAnuncios}
        {lista?.map(anuncio => <LinhaAnuncio key={anuncio.id} anuncio={anuncio}
          editar={guardiao ? () => ir({ tipo: 'formulario', anuncio }) : undefined}
          excluir={() => { definirAviso(''); ir({ tipo: 'excluir', anuncio }); }} />)}
        {(anuncios.dados?.length || 0) > limite && <Botao rotulo="Carregar mais anúncios" secundario acao={() => definirLimite(limite + tamanho)} />}
        {!!lista?.length && <Botao rotulo="Atualizar anúncios" icone="refresh" secundario acao={() => void anuncios.atualizar()} />}
      </>}
      {aba === 'Candidaturas' && <CandidaturasRecebidas guardiao={conta.id} revisao={revisao}
        abrir={item => ir({ tipo: 'candidatura', id: item.id })} />}
      {aba === 'Conversas' && <CaixaConversas id={conta.id} papel="guardian" abrir={chat => ir({ tipo: 'chat', chat })} />}
      {aba === 'Perfil' && <>
        <IdentidadePerfil nome={guardiao?.name || conta.name} email={guardiao?.email || conta.email}
          papel={guardiao ? (guardiao.guardian_type === 'ngo' ? 'ONG' : 'Doador individual') : 'Guardião'} />
        {guardiao && <AcaoPerfil titulo="Editar localidade" icone="map-marker-outline"
          descricao={localidadeCompleta ? [guardiao.city, guardiao.state].join(', ') : 'Informe a cidade e o estado dos seus anúncios'}
          abrir={() => ir({ tipo: 'localidade' })} />}
        <ConfiguracoesPerfil />
        <Botao rotulo="Sair da conta" icone="logout" secundario acao={() => void envio.executar(sair)} desativado={envio.ocupado} />
      </>}
    </ConteudoAba>
    {tela && <TelaSobreposta fechar={() => { if (!salvando && !envio.ocupado) fecharTela(); }}>
      {tela.tipo === 'formulario' && guardiao && <FormularioPet guardiao={guardiao} anuncio={tela.anuncio}
        fechar={fecharTela} informarEnvio={definirSalvando}
        concluir={() => concluir(tela.anuncio ? 'Anúncio atualizado.' : 'Animal publicado no catálogo.', 'Anúncios')} />}
      {tela.tipo === 'localidade' && guardiao && <EditarLocalidade guardiao={guardiao} fechar={fecharTela} informarEnvio={definirSalvando}
        concluir={async () => { await perfil.atualizar(); concluir('Localidade atualizada.', aba); }} />}
      {tela.tipo === 'candidatura' && <RevisarCandidatura guardiao={conta.id} id={tela.id} fechar={fecharTela} informarEnvio={definirSalvando}
        conversar={chat => ir({ tipo: 'chat', chat })} />}
      {tela.tipo === 'chat' && <TelaChat chat={tela.chat} conta={conta} fechar={fecharTela} />}
      {tela.tipo === 'excluir' && <PaginaConta titulo="Excluir anúncio" descricao={'O anúncio de ' + tela.anuncio.name + ' sairá do catálogo.'}>
        <Aviso texto={envio.erro} />
        <Botao rotulo={envio.ocupado ? 'Excluindo…' : 'Confirmar exclusão'} acao={() => void envio.executar(async () => {
          try {
            await excluirAnuncio(conta.id, tela.anuncio);
            concluir('Anúncio excluído.', 'Anúncios');
          } catch (erro) {
            if (erro instanceof ErroPainel) { concluir(erro.message, 'Anúncios'); return; }
            throw erro;
          }
        })} desativado={envio.ocupado} />
        <Botao rotulo="Cancelar" acao={fecharTela} secundario desativado={envio.ocupado} />
      </PaginaConta>}
    </TelaSobreposta>}
  </EstruturaAbas>;
}

const estilos = StyleSheet.create({
  titulo: { fontSize: 34, lineHeight: 43 },
  anuncio: { borderWidth: 1, borderRadius: 18, padding: 10, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 9 },
  foto: { width: 62, height: 62, borderRadius: 12 },
  dadosAnuncio: { flex: 1, minWidth: 90, gap: 4 },
  acoesAnuncio: { flexDirection: 'row', gap: 4, marginLeft: 'auto' },
});
