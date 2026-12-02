import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, FlatList, Modal, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Aviso, Campo } from './auth/telas';
import { Botao, Folha, Opcao, Texto, Titulo, usarTema } from './interface';
import { especies, filtrosIniciais, idades, listarPets, portes, sexos, tamanhoPagina, type Filtros, type Pet } from './catalogo';

export function GrupoOpcoes<T extends string>({ titulo, opcoes, valor, escolher }: {
  titulo: string; opcoes: ReadonlyArray<readonly [T, string]>; valor: T; escolher: (item: T) => void;
}) {
  return <View style={{ gap: 6 }}>
    <Texto tipo="enfase">{titulo}</Texto>
    <View style={estilos.opcoes}>{opcoes.map(([item, nome]) =>
      <Opcao key={item} rotulo={nome} ativa={item === valor} acao={() => escolher(item)} />)}</View>
  </View>;
}

export function opcoes<T extends string>(lista: Record<T, string>) {
  return Object.entries(lista) as [T, string][];
}

export function EstadoConsulta({ ocupado, erro, atualizar, vazio }: {
  ocupado: boolean; erro: boolean; atualizar: () => void; vazio?: string;
}) {
  const tema = usarTema();
  if (ocupado) return <ActivityIndicator accessibilityLabel="Carregando" color={tema.primario} />;
  if (erro) return <View style={{ gap: 8 }}><Aviso texto="Não foi possível carregar os dados." />
    <Botao rotulo="Tentar novamente" acao={atualizar} secundario /></View>;
  return vazio ? <Texto>{vazio}</Texto> : null;
}

export function TelaSobreposta({ fechar, children }: { fechar: () => void; children: ReactNode }) {
  return <Modal animationType="slide" onRequestClose={fechar}>
    <SafeAreaProvider>{children}</SafeAreaProvider>
  </Modal>;
}

export function Explorar({ filtros, alterar, card, ativo }: {
  filtros: Filtros; alterar: (filtros: Filtros) => void; card: (pet: Pet) => ReactNode; ativo: boolean;
}) {
  const [pesquisa, definirPesquisa] = useState(filtros.nome);
  const [rascunho, editarFiltros] = useState<Filtros>();
  const [consulta, definirConsulta] = useState(filtros);
  const [pets, definirPets] = useState<Pet[]>([]);
  const [proxima, definirProxima] = useState(0);
  const [temMais, definirTemMais] = useState(false);
  const [ocupado, definirOcupado] = useState(true);
  const [erro, definirErro] = useState(false);
  const [revisao, recarregar] = useState(0);
  const [pagina, definirPagina] = useState(0);
  const tema = usarTema();

  useEffect(() => { definirPesquisa(filtros.nome); }, [filtros.nome]);
  useEffect(() => {
    const tempo = setTimeout(() => {
      definirPagina(0);
      definirConsulta({ ...filtros, nome: pesquisa });
    }, 300);
    return () => clearTimeout(tempo);
  }, [filtros, pesquisa]);
  useEffect(() => {
    if (!ativo) return;
    let vigente = true;
    definirOcupado(true);
    definirErro(false);
    if (pagina === 0) definirPets([]);
    listarPets(consulta, pagina).then(dados => {
      if (!vigente) return;
      definirPets(anteriores => {
        const itens = pagina === 0 ? [] : anteriores;
        return [...new Map([...itens, ...dados].map(pet => [pet.id, pet])).values()];
      });
      definirProxima(pagina + dados.length);
      definirTemMais(dados.length === tamanhoPagina);
    }).catch(() => { if (vigente) definirErro(true); }).finally(() => {
      if (vigente) definirOcupado(false);
    });
    return () => { vigente = false; };
  }, [ativo, consulta, pagina, revisao]);

  const cabecalho = <View style={estilos.grupo}>
    <Titulo style={estilos.titulo}>Explore os animais</Titulo>
    <Campo rotulo="Buscar por nome" value={pesquisa} onChangeText={definirPesquisa} returnKeyType="search" />
    <GrupoOpcoes titulo="Espécie" valor={filtros.especie} escolher={especie => alterar({ ...filtros, nome: pesquisa, especie })}
      opcoes={ [['', 'Todos'], ...opcoes(especies)] } />
    <Botao rotulo="Filtros de porte, idade e sexo" icone="tune-variant" secundario
      acao={() => editarFiltros({ ...filtros, nome: pesquisa })} />
  </View>;
  return <View style={{ flex: 1 }}>
    <FlatList data={pets} numColumns={2} keyExtractor={pet => pet.id} columnWrapperStyle={estilos.linhaCatalogo}
      renderItem={({ item, index }) => <View style={[estilos.item, index % 2 === 0 ? estilos.esquerda : estilos.direita]}>{card(item)}</View>}
      keyboardShouldPersistTaps="handled" contentContainerStyle={estilos.lista} ListHeaderComponent={cabecalho}
      ListHeaderComponentStyle={estilos.cabecalhoCatalogo}
      refreshing={ocupado && pagina === 0} onRefresh={() => { definirPagina(0); recarregar(valor => valor + 1); }}
      ListFooterComponent={<View style={estilos.grupo}>
        <EstadoConsulta ocupado={ocupado} erro={erro} atualizar={() => recarregar(valor => valor + 1)}
          vazio={pets.length ? undefined : 'Nenhum animal encontrado com esses filtros.'} />
        {temMais && !ocupado && !erro && <Botao rotulo="Carregar mais animais" acao={() => definirPagina(proxima)} secundario />}
      </View>} style={{ backgroundColor: tema.fundo }} />
    {rascunho && <Folha titulo="Filtrar animais" fechar={() => editarFiltros(undefined)}>
      <GrupoOpcoes titulo="Porte" valor={rascunho.porte} escolher={porte => editarFiltros({ ...rascunho, porte })} opcoes={ [['', 'Todos'], ...opcoes(portes)] } />
      <GrupoOpcoes titulo="Faixa etária" valor={rascunho.idade} escolher={idade => editarFiltros({ ...rascunho, idade })} opcoes={ [['', 'Todas'], ...opcoes(idades)] } />
      <GrupoOpcoes titulo="Sexo" valor={rascunho.sexo} escolher={sexo => editarFiltros({ ...rascunho, sexo })} opcoes={ [['', 'Todos'], ...opcoes(sexos)] } />
      <Botao rotulo="Aplicar filtros" acao={() => { alterar(rascunho); editarFiltros(undefined); }} />
      <Botao rotulo="Limpar filtros" secundario acao={() => editarFiltros({ ...filtrosIniciais, nome: pesquisa })} />
    </Folha>}
  </View>;
}

export function ListaPets({ pets, card }: { pets: Pet[]; card: (pet: Pet) => ReactNode }) {
  const { width, fontScale } = useWindowDimensions();
  const duasColunas = width >= 380 && fontScale <= 1.2;
  return <View style={duasColunas ? estilos.grade : estilos.grupo}>{pets.map(pet =>
    <View key={pet.id} style={duasColunas ? estilos.coluna : undefined}>{card(pet)}</View>)}</View>;
}

const estilos = StyleSheet.create({
  grupo: { gap: 12 },
  titulo: { fontSize: 32, lineHeight: 40 },
  opcoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  lista: { width: '100%', maxWidth: 550, alignSelf: 'center', padding: 16, paddingBottom: 24 },
  cabecalhoCatalogo: { marginBottom: 16 },
  linhaCatalogo: { marginBottom: 12 },
  item: { width: '50%' },
  esquerda: { paddingRight: 5 },
  direita: { paddingLeft: 5 },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  coluna: { width: '48%' },
});
