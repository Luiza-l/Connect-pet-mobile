import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import { Aviso } from '../auth/telas';
import { FormularioAdocao, MinhasAdocoes } from '../adocao';
import { filtrosIniciais, listarPets, type Filtros, type Pet } from '../catalogo';
import { listarFavoritos, obterPerfil, salvarFavorito, TelaPerfil } from '../conta';
import { useConsulta } from '../consulta';
import { Botao, CardPet, Titulo } from '../interface';
import { CapaInicio, GuiaInicio, HistoriaPet } from '../inicio';
import { TelaMatch } from '../match';
import { abrirConversa, CaixaConversas, TelaChat, type Chat } from '../mensagens';
import DetalhePet from '../DetalhePet';
import { EstadoConsulta, Explorar, ListaPets, TelaSobreposta } from '../telas';
import type { Perfil } from './Raiz';
import { ConteudoAba, EstruturaAbas } from './EstruturaAbas';

const abas = [
  ['Início', 'home-outline'], ['Explorar', 'compass-outline'], ['Favoritos', 'heart-outline'],
  ['Minhas adoções', 'clipboard-text-outline'], ['Perfil', 'account-circle-outline'],
] as const;
type Aba = typeof abas[number][0];
const ultimoDisponivel = () => listarPets(filtrosIniciais, 0, 1, true);

export default function AreaAdotante({ conta }: { conta: Perfil }) {
  const [aba, definirAba] = useState<Aba>('Início');
  const [filtros, definirFiltros] = useState<Filtros>(filtrosIniciais);
  const [detalhe, definirDetalhe] = useState<Pet>();
  const [adocao, definirAdocao] = useState<Pet>();
  const [enviandoAdocao, informarEnvio] = useState(false);
  const [match, abrirMatch] = useState(false);
  const [caixa, abrirCaixa] = useState(false);
  const [chat, definirChat] = useState<Chat>();
  const [aviso, definirAviso] = useState('');
  const [revisao, revisarCandidaturas] = useState(0);
  const perfil = useConsulta(useCallback(() => obterPerfil(conta.id), [conta.id]));
  const vitrine = useConsulta(ultimoDisponivel);
  const destaque = vitrine.dados?.[0];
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
          <CapaInicio rotulo="Fazer o match" acao={() => abrirMatch(true)} />
          <Titulo>Chegou por aqui</Titulo>
          <EstadoConsulta {...vitrine} vazio={vitrine.dados?.length === 0 ? 'Os próximos pets disponíveis vão aparecer aqui.' : undefined} />
          {destaque && <HistoriaPet pet={destaque} abrir={() => abrirDetalhe(destaque)} />}
          <GuiaInicio />
        </>)}
      {aba === 'Favoritos' && <>
        <Titulo style={estilos.titulo}>Favoritos</Titulo>
        <EstadoConsulta {...favoritos} ocupado={favoritos.ocupado && !favoritos.dados}
          vazio={favoritos.dados?.length === 0 ? 'Toque no coração de um anúncio para salvá-lo aqui.' : undefined} />
        <ListaPets pets={favoritos.dados || []} card={card} />
        <Botao rotulo="Explorar animais" secundario acao={() => ir('Explorar')} />
      </>}
      {aba === 'Minhas adoções' && <MinhasAdocoes versao={revisao} abrirChat={item => definirChat({
        id: item.id, tipo: 'candidatura', titulo: item.pets?.name || item.pet_name || 'Candidatura',
        responsavel: item.guardian_name || item.pets?.guardian_name,
      })} />}
      {aba === 'Perfil' && <TelaPerfil conta={conta} perfil={perfil} abrirConversas={() => abrirCaixa(true)} />}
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
});
