import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import { Aviso, Campo } from '../auth/telas';
import { FormularioAdocao, MinhasAdocoes } from '../adocao';
import { filtrosIniciais, listarPets, type Filtros, type Pet } from '../catalogo';
import { listarFavoritos, obterPerfil, salvarFavorito, TelaPerfil } from '../conta';
import { useConsulta } from '../consulta';
import { Botao, CardPet, Icone, Texto, Titulo, usarTema } from '../interface';
import { TelaMatch } from '../match';
import { abrirConversa, CaixaConversas, TelaChat, type Chat } from '../mensagens';
import DetalhePet from '../DetalhePet';
import { EstadoConsulta, Explorar, GrupoOpcoes, ListaPets, TelaSobreposta } from '../telas';
import type { Perfil } from './Raiz';
import { ConteudoAba, EstruturaAbas } from './EstruturaAbas';

const abas = [
  ['Início', 'home-outline'], ['Explorar', 'compass-outline'], ['Favoritos', 'heart-outline'],
  ['Minhas adoções', 'clipboard-text-outline'], ['Perfil', 'account-circle-outline'],
] as const;
type Aba = typeof abas[number][0];
const recentes = () => listarPets(filtrosIniciais, 0, 4, true);

export default function AreaAdotante({ conta }: { conta: Perfil }) {
  const tema = usarTema();
  const [aba, definirAba] = useState<Aba>('Início');
  const [filtros, definirFiltros] = useState<Filtros>(filtrosIniciais);
  const [busca, definirBusca] = useState('');
  const [detalhe, definirDetalhe] = useState<Pet>();
  const [adocao, definirAdocao] = useState<Pet>();
  const [enviandoAdocao, informarEnvio] = useState(false);
  const [match, abrirMatch] = useState(false);
  const [caixa, abrirCaixa] = useState(false);
  const [chat, definirChat] = useState<Chat>();
  const [aviso, definirAviso] = useState('');
  const [revisao, revisarCandidaturas] = useState(0);
  const perfil = useConsulta(useCallback(() => obterPerfil(conta.id), [conta.id]));
  const vitrine = useConsulta(recentes);
  const favoritos = useConsulta(useCallback(() => listarFavoritos(conta.id), [conta.id]));
  const atualizandoFavorito = useRef(false);

  useEffect(() => {
    if (aba === 'Favoritos') void favoritos.atualizar();
  }, [aba, favoritos.atualizar]);

  function ir(destino: Aba) {
    Keyboard.dismiss();
    definirAviso('');
    definirAba(destino);
  }
  function explorar(especie: Filtros['especie'] = '') {
    definirFiltros({ ...filtrosIniciais, nome: busca, especie });
    ir('Explorar');
  }
  function abrirDetalhe(pet: Pet) {
    Keyboard.dismiss();
    definirDetalhe(pet);
  }
  const ehFavorito = (pet: Pet) => !!favoritos.dados?.some(item => item.id === pet.id);
  async function alternar(pet: Pet) {
    if (atualizandoFavorito.current || !favoritos.dados) return;
    atualizandoFavorito.current = true;
    definirAviso('');
    try {
      await salvarFavorito(conta.id, pet.id, !ehFavorito(pet));
      await favoritos.atualizar();
    } catch {
      definirAviso('Não foi possível atualizar seu favorito.');
      throw new Error();
    } finally {
      atualizandoFavorito.current = false;
    }
  }
  function card(pet: Pet, compacto = false) {
    return <CardPet pet={pet} compacto={compacto} favorito={ehFavorito(pet)} abrir={() => abrirDetalhe(pet)}
      alternarFavorito={favoritos.dados && (() => { void alternar(pet).catch(() => {}); })} />;
  }
  async function conversar(pet: Pet) {
    const id = await abrirConversa(pet.id);
    definirDetalhe(undefined);
    definirChat({ id, tipo: 'animal', titulo: pet.name, responsavel: pet.guardian_name });
  }
  function concluirAdocao(mensagem: string) {
    definirAdocao(undefined);
    ir('Minhas adoções');
    revisarCandidaturas(valor => valor + 1);
    void vitrine.atualizar();
    definirAviso(mensagem);
  }
  function fecharTela() {
    if (enviandoAdocao) return;
    if (chat) definirChat(undefined);
    else if (adocao) definirAdocao(undefined);
    else if (detalhe) definirDetalhe(undefined);
    else abrirCaixa(false);
  }

  return <EstruturaAbas abas={abas} ativa={aba} selecionar={ir}>
    {(aviso || (favoritos.erro && aba !== 'Favoritos')) && <View style={estilos.aviso}>
      <Aviso texto={aviso || 'Favoritos indisponíveis. Abra a aba Favoritos para tentar novamente.'} />
    </View>}
    <View style={{ flex: 1, display: aba === 'Explorar' ? 'flex' : 'none' }}>
      <Explorar filtros={filtros} alterar={definirFiltros} card={pet => card(pet, true)} ativo={aba === 'Explorar'} />
    </View>
    {aba !== 'Explorar' && <ConteudoAba key={aba}>
      {aba === 'Início' && (match
        ? <TelaMatch perfil={perfil.dados} fechar={() => abrirMatch(false)} card={card} />
        : <>
          <Titulo style={estilos.titulo}>Olá, {(perfil.dados?.name || conta.name).trim().split(/\s+/)[0]}</Titulo>
          <Campo rotulo="Buscar animal pelo nome" value={busca} onChangeText={definirBusca} returnKeyType="search" onSubmitEditing={() => explorar()} />
          <Botao rotulo="Buscar animais" icone="magnify" acao={() => explorar()} />
          <GrupoOpcoes titulo="Explore por espécie" valor="" opcoes={ [['dog', 'Cães'], ['cat', 'Gatos']] as Array<[Filtros['especie'], string]> }
            escolher={explorar} />
          <View style={[estilos.destaque, { backgroundColor: tema.suave }]}>
            <Icone nome="paw" cor={tema.primario} tamanho={28} />
            <Titulo>Adoção responsável</Titulo>
            <Texto>Encontre um animal que combine com seu lar e com sua rotina.</Texto>
            <Botao rotulo="Encontrar recomendações" icone="star-four-points-outline" acao={() => abrirMatch(true)} />
          </View>
          <View style={estilos.atalhos}>
            <Botao rotulo="Favoritos" secundario acao={() => ir('Favoritos')} />
            <Botao rotulo="Minhas adoções" secundario acao={() => ir('Minhas adoções')} />
          </View>
          <Titulo>Recém-chegados</Titulo>
          <EstadoConsulta {...vitrine} vazio={vitrine.dados?.length === 0 ? 'Nenhum animal disponível no momento.' : undefined} />
          <ListaPets pets={vitrine.dados || []} card={card} />
        </>)}
      {aba === 'Favoritos' && <>
        <Titulo style={estilos.titulo}>Favoritos</Titulo>
        <EstadoConsulta {...favoritos} ocupado={favoritos.ocupado && !favoritos.dados}
          vazio={favoritos.dados?.length === 0 ? 'Toque no coração de um anúncio para salvá-lo aqui.' : undefined} />
        <ListaPets pets={favoritos.dados || []} card={card} />
        <Botao rotulo="Explorar animais" secundario acao={() => explorar()} />
      </>}
      {aba === 'Minhas adoções' && <MinhasAdocoes versao={revisao} abrirChat={item => definirChat({
        id: item.id, tipo: 'candidatura', titulo: item.pets?.name || item.pet_name || 'Candidatura',
        responsavel: item.guardian_name || item.pets?.guardian_name,
      })} />}
      {aba === 'Perfil' && <TelaPerfil id={conta.id} aoSalvar={() => void perfil.atualizar()} abrirConversas={() => abrirCaixa(true)} />}
    </ConteudoAba>}
    {(detalhe || adocao || caixa || chat) && <TelaSobreposta fechar={fecharTela}>
      {detalhe && <DetalhePet key={detalhe.id} pet={detalhe} fechar={fecharTela}
        favorito={ehFavorito(detalhe)} alternar={() => alternar(detalhe)} conversar={conversar}
        adotar={pet => { definirDetalhe(undefined); definirAdocao(pet); }} />}
      {adocao && <FormularioAdocao id={conta.id} pet={adocao} fechar={fecharTela}
        finalizar={concluirAdocao} informarEnvio={informarEnvio} />}
      {caixa && !chat && <CaixaConversas id={conta.id} fechar={fecharTela} abrir={definirChat} />}
      {chat && <TelaChat key={chat.id} chat={chat} conta={conta} fechar={fecharTela} />}
    </TelaSobreposta>}
  </EstruturaAbas>;
}

const estilos = StyleSheet.create({
  aviso: { paddingHorizontal: 16, width: '100%', maxWidth: 550, alignSelf: 'center' },
  titulo: { fontSize: 34, lineHeight: 43 },
  destaque: { padding: 17, gap: 9, borderRadius: 20 },
  atalhos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
