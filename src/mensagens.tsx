import { randomUUID } from 'expo-crypto';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Aviso, PaginaConta, useEnvio } from './auth/telas';
import { useConsulta } from './consulta';
import { Botao, BotaoIcone, Folha, Icone, Texto, Titulo, usarTema } from './interface';
import { fontes } from './tema';
import type { Perfil } from './navigation/Raiz';
import { supabase } from './services/supabase/cliente';
import { EstadoConsulta } from './telas';

export type Chat = { id: string; tipo: 'animal' | 'candidatura'; titulo: string; responsavel?: string | null };
type Conversa = {
  id: string; nome_pet: string; nome_responsavel: string; nome_interessado: string; ultima_mensagem: string | null;
  atividade_em: string; nao_lida: boolean;
};
type Mensagem = { id: string; remetente: string; nome?: string; conteudo: string; data: string; lida?: boolean; sistema?: boolean };
const tamanho = 25;

export async function abrirConversa(id: string) {
  const { data, error } = await supabase.rpc('abrir_conversa_pet', { animal_id: id });
  if (error || typeof data !== 'string') throw error || new Error();
  return data;
}

function useAtualizacao(id: string, tempoReal: boolean, atualizar: () => Promise<void>) {
  useEffect(() => {
    let atualizacao: ReturnType<typeof setTimeout> | undefined;
    const agendar = () => {
      clearTimeout(atualizacao);
      atualizacao = setTimeout(() => void atualizar(), 180);
    };
    const evento = AppState.addEventListener('change', estado => { if (estado === 'active') agendar(); });
    const intervalo = setInterval(() => {
      if (AppState.currentState !== 'background') agendar();
    }, tempoReal ? 30000 : 12000);
    const canal = tempoReal ? supabase.channel('mobile-caixa-' + id + '-' + randomUUID())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'conversas_pet' }, agendar)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'mensagens_pet' }, agendar)
      .subscribe(estado => { if (estado === 'SUBSCRIBED') agendar(); }) : undefined;
    return () => {
      evento.remove();
      clearInterval(intervalo);
      clearTimeout(atualizacao);
      if (canal) void supabase.removeChannel(canal);
    };
  }, [id, tempoReal, atualizar]);
}

export function CaixaConversas({ id, papel = 'adopter', fechar, abrir }: {
  id: string; papel?: Perfil['role']; fechar?: () => void; abrir: (chat: Chat) => void;
}) {
  const tema = usarTema();
  const [limite, definirLimite] = useState(tamanho);
  const caixa = useConsulta(useCallback(async () => {
    const { data, error } = await supabase.from('caixa_conversas_pet')
      .select('id,nome_pet,nome_responsavel,nome_interessado,ultima_mensagem,atividade_em,nao_lida')
      .order('atividade_em', { ascending: false }).order('id').limit(limite + 1);
    if (error) throw error;
    return data as Conversa[];
  }, [limite]));
  useAtualizacao(id, true, caixa.atualizar);
  const conteudo = <>
    <EstadoConsulta {...caixa} ocupado={caixa.ocupado && !caixa.dados}
      vazio={caixa.dados?.length === 0
        ? papel === 'guardian' ? 'As mensagens sobre seus anúncios aparecerão aqui.' : 'Abra o anúncio de um animal para iniciar uma conversa.'
        : undefined} />
    {caixa.dados?.slice(0, limite).map(item => {
      const participante = papel === 'guardian' ? item.nome_interessado : item.nome_responsavel;
      return <Pressable key={item.id} accessibilityRole="button"
        accessibilityLabel={[item.nome_pet, participante, item.nao_lida ? 'Mensagem nova' : null].filter(Boolean).join(', ')}
        onPress={() => abrir({ id: item.id, tipo: 'animal', titulo: item.nome_pet, responsavel: participante })}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18,
          backgroundColor: item.nao_lida ? tema.suave : tema.superficie, borderColor: tema.borda, borderWidth: 1, opacity: pressed ? 0.7 : 1 })}>
        <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: tema.suave, alignItems: 'center', justifyContent: 'center' }}>
          <Icone nome="message-outline" cor={tema.primario} tamanho={20} />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Texto tipo="enfase">{participante}</Texto>
          <Texto style={{ color: tema.secundario }} numberOfLines={1}>{item.nome_pet}</Texto>
          {!!item.ultima_mensagem && <Texto numberOfLines={2}>{item.ultima_mensagem}</Texto>}
          {item.nao_lida && <Texto tipo="enfase" style={{ color: tema.primario }}>Mensagem nova</Texto>}
        </View>
        <Icone nome="chevron-right" cor={tema.secundario} tamanho={20} />
      </Pressable>;
    })}
    {(caixa.dados?.length || 0) > limite && <Botao rotulo="Carregar mais conversas" secundario acao={() => definirLimite(limite + tamanho)} />}
  </>;
  return fechar ? <PaginaConta titulo="Conversas">
    <Botao rotulo="Voltar" secundario icone="arrow-left" acao={fechar} />
    {conteudo}
  </PaginaConta> : conteudo;
}

async function historico(chat: Chat, limite: number) {
  if (chat.tipo === 'animal') {
    const { data, error } = await supabase.from('mensagens_pet').select('id,remetente_id,conteudo,enviada_em,lida')
      .eq('conversa_id', chat.id).order('enviada_em', { ascending: false }).order('id', { ascending: false }).limit(limite + 1);
    if (error) throw error;
    return data.map(item => ({ id: item.id, remetente: item.remetente_id, conteudo: item.conteudo, data: item.enviada_em, lida: item.lida }) as Mensagem);
  }
  const { data, error } = await supabase.from('application_messages').select('id,sender_id,sender_name,sender_role,message,created_at')
    .eq('application_id', chat.id).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(limite + 1);
  if (error) throw error;
  return data.map(item => ({ id: item.id, remetente: item.sender_id, nome: item.sender_name, conteudo: item.message,
    data: item.created_at, sistema: item.sender_role === 'system' }) as Mensagem);
}

async function apagarMensagem(chat: Chat, remetente: string, id: string) {
  const animal = chat.tipo === 'animal';
  const tabela = supabase.from(animal ? 'mensagens_pet' : 'application_messages');
  const filtro = animal ? { id, conversa_id: chat.id, remetente_id: remetente } : { id, application_id: chat.id, sender_id: remetente };
  const { data, error } = await tabela.delete().match(filtro).select('id');
  if (error) throw error;
  if (!data.length) {
    // Outro aparelho pode ter apagado a mesma mensagem enquanto a confirmação estava aberta.
    const restante = await tabela.select('id').match(filtro).maybeSingle();
    if (restante.error || restante.data) throw restante.error || new Error();
  }
}

function ConfirmacaoExclusao({ mensagem, fechar, confirmar }: {
  mensagem: Mensagem; fechar: () => void; confirmar: () => Promise<void>;
}) {
  const exclusao = useEnvio();
  return <Folha titulo="Apagar mensagem?" fechar={() => { if (!exclusao.ocupado) fechar(); }}>
    <Texto numberOfLines={3}>“{mensagem.conteudo}”</Texto>
    <Texto>A mensagem será apagada para todos nesta conversa.</Texto>
    <Aviso texto={exclusao.erro && 'Não foi possível apagar a mensagem. Tente novamente.'} />
    <Botao rotulo={exclusao.ocupado ? 'Apagando…' : 'Apagar para todos'} icone="delete-outline"
      desativado={exclusao.ocupado} acao={() => void exclusao.executar(confirmar)} />
    <Botao rotulo="Cancelar" secundario desativado={exclusao.ocupado} acao={fechar} />
  </Folha>;
}

async function enviar(chat: Chat, conta: Perfil, id: string, conteudo: string) {
  const tabela = chat.tipo === 'animal' ? 'mensagens_pet' : 'application_messages';
  const vinculo = chat.tipo === 'animal' ? 'conversa_id' : 'application_id';
  const campo = chat.tipo === 'animal' ? 'conteudo' : 'message';
  const { error } = chat.tipo === 'animal'
    ? await supabase.from('mensagens_pet').insert({ id, conversa_id: chat.id, conteudo })
    : await supabase.from('application_messages').insert({
      id, application_id: chat.id, sender_id: conta.id, sender_name: conta.name,
      sender_role: conta.role === 'guardian' ? 'guardian' : 'candidate', message: conteudo,
    });
  if (!error) return;
  const { data } = await supabase.from(tabela).select('id').eq('id', id).eq(vinculo, chat.id).eq(campo, conteudo).maybeSingle();
  if (!data) throw error;
}

export function TelaChat({ chat, conta, fechar }: { chat: Chat; conta: Perfil; fechar: () => void }) {
  const tema = usarTema();
  const limite = useRef(tamanho);
  const rolagem = useRef<FlatList<Mensagem>>(null);
  const [texto, editar] = useState('');
  const [paraApagar, selecionarParaApagar] = useState<Mensagem>();
  const envio = useEnvio();
  const pendente = useRef<{ id: string; conteudo: string } | null>(null);
  const lista = useConsulta(useCallback(async () => {
    const quantidade = limite.current;
    const dados = await historico(chat, quantidade);
    return { mensagens: dados.slice(0, quantidade), temAnteriores: dados.length > quantidade };
  }, [chat]));
  useAtualizacao(chat.id, chat.tipo === 'animal', lista.atualizar);
  const mensagens = lista.dados?.mensagens;
  const ultima = mensagens?.find(item => item.remetente !== conta.id && item.lida === false)?.data;

  useEffect(() => {
    if (chat.tipo !== 'animal' || !ultima) return;
    void supabase.from('mensagens_pet').update({ lida: true }).eq('conversa_id', chat.id)
      .neq('remetente_id', conta.id).eq('lida', false).lte('enviada_em', ultima).then(() => {});
  }, [chat.id, chat.tipo, conta.id, ultima]);

  function mandar() {
    const conteudo = texto.trim();
    void envio.executar(async () => {
      if (pendente.current?.conteudo !== conteudo) pendente.current = { id: randomUUID(), conteudo };
      await enviar(chat, conta, pendente.current.id, conteudo);
      pendente.current = null;
      editar('');
      await lista.atualizar();
      rolagem.current?.scrollToOffset({ offset: 0, animated: false });
    }, conteudo ? '' : 'Escreva uma mensagem.');
  }

  return <SafeAreaView style={[estilos.tela, { backgroundColor: tema.fundo }]}>
    <KeyboardAvoidingView style={estilos.conversa} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[estilos.barra, { backgroundColor: tema.superficie, borderBottomWidth: 1, borderColor: tema.borda }]}>
        <BotaoIcone rotulo="Voltar" icone="arrow-left" acao={fechar} />
        <View style={estilos.tela}>
          <Titulo style={estilos.titulo}>{chat.titulo}</Titulo>
          {!!chat.responsavel && <Texto numberOfLines={1} style={{ color: tema.secundario }}>{chat.responsavel}</Texto>}
        </View>
        <BotaoIcone rotulo="Atualizar mensagens" icone="refresh" acao={() => void lista.atualizar()} />
      </View>
      <EstadoConsulta {...lista} ocupado={lista.ocupado && !lista.dados} />
      <FlatList ref={rolagem} inverted style={estilos.tela} contentContainerStyle={estilos.historico}
        data={mensagens} keyExtractor={item => item.id} keyboardShouldPersistTaps="handled"
        maintainVisibleContentPosition={{ minIndexForVisible: 0, autoscrollToTopThreshold: 80 }}
        ListEmptyComponent={mensagens?.length === 0 ? <Texto>Esta conversa ainda não tem mensagens.</Texto> : null}
        ListFooterComponent={lista.dados?.temAnteriores ? <Botao rotulo="Carregar mensagens anteriores" secundario
          desativado={lista.ocupado} acao={() => {
            limite.current = lista.dados!.mensagens.length + tamanho;
            void lista.atualizar();
          }} /> : null}
        renderItem={({ item }) => {
          const enviada = item.remetente === conta.id;
          return <View style={[estilos.balao, { backgroundColor: enviada ? tema.suave : tema.superficie,
            borderColor: tema.borda, alignSelf: enviada ? 'flex-end' : 'flex-start' }]}>
            <View style={estilos.autoria}>
              <Texto tipo="enfase" style={{ flexShrink: 1 }}>{enviada ? 'Você' : item.nome || chat.responsavel || 'Responsável'}</Texto>
              {enviada && !item.sistema && <BotaoIcone rotulo="Apagar mensagem" icone="delete-outline" fundo={tema.suave}
                cor={tema.secundario} acao={() => selecionarParaApagar(item)} />}
            </View>
            <Texto>{item.conteudo}</Texto>
            <Texto style={{ color: tema.secundario, fontSize: 12 }}>{new Date(item.data).toLocaleString('pt-BR')}</Texto>
          </View>;
        }} />
      <Aviso texto={envio.erro} />
      <View style={[estilos.barra, { backgroundColor: tema.superficie, borderTopWidth: 1, borderColor: tema.borda }]}>
        <TextInput accessibilityLabel="Mensagem" placeholder="Escreva uma mensagem…" placeholderTextColor={tema.secundario}
          value={texto} onChangeText={editar} multiline maxLength={4000} editable={!envio.ocupado}
          style={[estilos.entrada, { color: tema.texto, borderColor: tema.borda }]} />
        <BotaoIcone rotulo={envio.ocupado ? 'Enviando…' : 'Enviar mensagem'} icone="send" acao={mandar}
          cor={tema.sobrePrimario} fundo={tema.primario} desativado={envio.ocupado || !texto.trim()} />
      </View>
    </KeyboardAvoidingView>
    {paraApagar && <ConfirmacaoExclusao mensagem={paraApagar} fechar={() => selecionarParaApagar(undefined)}
      confirmar={async () => {
        await apagarMensagem(chat, conta.id, paraApagar.id);
        selecionarParaApagar(undefined);
        await lista.atualizar();
      }} />}
  </SafeAreaView>;
}

const estilos = StyleSheet.create({
  tela: { flex: 1 },
  conversa: { flex: 1, width: '100%', maxWidth: 600, alignSelf: 'center' },
  barra: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, gap: 8 },
  titulo: { fontSize: 21, lineHeight: 28 },
  historico: { paddingHorizontal: 14, paddingVertical: 8 },
  balao: { borderWidth: 1, borderRadius: 14, padding: 10, gap: 3, marginVertical: 4, maxWidth: '92%' },
  autoria: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  entrada: { flex: 1, minHeight: 44, maxHeight: 112, padding: 10, borderWidth: 1, borderRadius: 14, fontFamily: fontes.regular, fontSize: 16 },
});
