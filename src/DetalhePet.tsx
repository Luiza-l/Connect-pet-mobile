import { useCallback, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { site } from './auth/retorno';
import { Aviso, useEnvio } from './auth/telas';
import { energias, especies, obterPet, obterResponsavel, portes, sexos, urlFoto, type Pet } from './catalogo';
import { useConsulta } from './consulta';
import { Botao, BotaoIcone, FotoPet, Icone, SeloSituacao, Texto, Titulo, usarTema, type NomeIcone } from './interface';

function GaleriaPet({ pet }: { pet: Pet }) {
  const tema = usarTema();
  const fotos = [...new Set((pet.photos || []).filter(foto => urlFoto(foto)))];
  const [escolhida, escolher] = useState<string>();
  const principal = fotos.find(foto => foto === escolhida) ?? fotos[0];
  return <View style={estilos.galeria}>
    <View style={[estilos.capa, { backgroundColor: tema.trilho }]}>
      <View accessible accessibilityRole="image" accessibilityLabel={principal ? 'Foto de ' + pet.name : 'Sem foto de ' + pet.name} style={StyleSheet.absoluteFill}>
        <FotoPet foto={principal} style={StyleSheet.absoluteFill} />
      </View>
      <View style={estilos.situacao}><SeloSituacao status={pet.status} /></View>
    </View>
    {fotos.length > 1 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.miniaturas}>
      {fotos.map((foto, indice) => <Pressable key={foto} accessibilityRole="button" aria-pressed={foto === principal}
        accessibilityLabel={'Ver foto ' + (indice + 1) + ' de ' + pet.name} accessibilityState={{ selected: foto === principal }}
        onPress={() => escolher(foto)}
        style={[estilos.miniatura, { borderColor: foto === principal ? tema.primario : tema.borda }]}>
        <FotoPet foto={foto} style={estilos.imagemMiniatura} />
      </Pressable>)}
    </ScrollView>}
  </View>;
}

function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  const tema = usarTema();
  return <View style={[estilos.secao, { backgroundColor: tema.superficie, borderColor: tema.borda }]}>
    <Titulo style={estilos.tituloSecao}>{titulo}</Titulo>
    {children}
  </View>;
}

function Paragrafo({ children }: { children: string }) {
  const tema = usarTema();
  return <Texto style={[estilos.paragrafo, { color: tema.secundario }]}>{children}</Texto>;
}

function Etiqueta({ texto, icone }: { texto: string; icone?: NomeIcone }) {
  const tema = usarTema();
  return <View style={[estilos.etiqueta, { backgroundColor: tema.suave }]}>
    {icone && <Icone nome={icone} tamanho={15} cor={tema.sobreSuave} />}
    <Texto tipo="enfase" style={[estilos.textoPequeno, { color: tema.sobreSuave }]}>{texto}</Texto>
  </View>;
}

const convivencia = { yes: 'Boa convivência', no: 'Não recomendada', unknown: 'Ainda não avaliada' };

export default function DetalhePet({ pet, fechar, favorito, alternar, adotar, conversar }: {
  pet: Pet; fechar: () => void; favorito: boolean; alternar: () => Promise<void>;
  adotar: (pet: Pet) => void; conversar: (pet: Pet) => Promise<void>;
}) {
  const tema = usarTema();
  const atual = useConsulta(useCallback(() => obterPet(pet.id), [pet.id]));
  const dados = atual.dados ?? pet;
  const responsavel = useConsulta(useCallback(() => obterResponsavel(dados.guardian_id), [dados.guardian_id]));
  const [mostraLink, definirMostraLink] = useState(false);
  const envio = useEnvio();
  const local = [dados.neighborhood, dados.city, dados.state].filter(Boolean).join(', ');
  const link = site + '/pets/' + dados.id;
  const saude = [
    ['Vacinação', dados.vaccinated],
    ['Castração', dados.castrated],
    ['Vermifugação', dados.dewormed],
  ] as const;
  const comportamento = [
    ['Nível de energia', energias[dados.energy_level]],
    ['Com crianças', convivencia[dados.compatible_with_children]],
    ['Com cães', convivencia[dados.compatible_with_dogs]],
    ['Com gatos', convivencia[dados.compatible_with_cats]],
  ];
  function compartilhar() {
    if (Platform.OS === 'web') { definirMostraLink(valor => !valor); return; }
    void envio.executar(async () => { await Share.share({ message: dados.name + ' · ' + link }); });
  }

  return <SafeAreaView style={[estilos.tela, { backgroundColor: tema.fundo }]}>
    <View style={[estilos.topo, { backgroundColor: tema.superficie, borderColor: tema.borda }]}>
      <View style={estilos.barra}>
        <Pressable accessibilityRole="button" onPress={fechar} style={({ pressed }) => [estilos.voltar, { opacity: pressed ? 0.65 : 1 }]}>
          <Icone nome="arrow-left" tamanho={20} cor={tema.texto} />
          <Texto tipo="enfase">Voltar</Texto>
        </Pressable>
        <BotaoIcone icone="share-variant-outline" rotulo="Compartilhar" acao={compartilhar} fundo={tema.fundo} />
        <BotaoIcone icone={favorito ? 'heart' : 'heart-outline'} rotulo={favorito ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
          selecionado={favorito} fundo={favorito ? tema.fundoFavorito : tema.fundo} cor={favorito ? tema.favorito : tema.texto}
          acao={() => void envio.executar(alternar)} desativado={envio.ocupado} />
      </View>
      {mostraLink && <Texto selectable style={[estilos.retorno, { color: tema.primario }]}>{link}</Texto>}
      {!!envio.erro && <View style={estilos.retorno}><Aviso texto={envio.erro} /></View>}
    </View>
    <ScrollView contentContainerStyle={estilos.pagina}>
      <GaleriaPet pet={dados} />
      <View style={estilos.resumo}>
        <View style={estilos.identidade}>
          <Texto tipo="enfase" style={[estilos.especie, { color: tema.primario }]}>{[especies[dados.species], dados.breed].filter(Boolean).join(' · ')}</Texto>
          <Titulo style={estilos.nome}>{dados.name}</Titulo>
          {!!local && <View style={estilos.emLinha}>
            <Icone nome="map-marker-outline" tamanho={17} cor={tema.primario} />
            <Texto style={[estilos.local, { color: tema.secundario }]}>{local}</Texto>
          </View>}
        </View>
        <View style={estilos.etiquetas}>
          {!!dados.approximate_age && <Etiqueta texto={dados.approximate_age} icone="calendar-outline" />}
          {!!portes[dados.size] && <Etiqueta texto={'Porte ' + portes[dados.size].toLowerCase()} icone="paw-outline" />}
          {!!sexos[dados.sex] && <Etiqueta texto={sexos[dados.sex]} />}
        </View>
        {!!dados.headline && <View style={[estilos.destaque, { borderColor: tema.primario }]}>
          <Texto style={estilos.paragrafo}>{dados.headline}</Texto>
        </View>}
        {dados.status !== 'adopted' && <Botao rotulo="Quero adotar" icone="heart-outline" acao={() => adotar(dados)} />}
      </View>

      {!!dados.story && <Secao titulo="História de resgate"><Paragrafo>{dados.story}</Paragrafo></Secao>}
      <Secao titulo="Comportamento e convivência">
        {!!dados.temperament_description && <Paragrafo>{dados.temperament_description}</Paragrafo>}
        {!!dados.temperament?.length && <View style={estilos.etiquetas}>
          {dados.temperament.map(traco => <Etiqueta key={traco} texto={traco} />)}
        </View>}
        {comportamento.filter(([, valor]) => valor).map(([rotulo, valor]) =>
          <View key={rotulo} style={[estilos.linhaFicha, { borderColor: tema.borda }]}>
            <Texto style={[estilos.rotuloFicha, { color: tema.secundario }]}>{rotulo}</Texto>
            <Texto tipo="enfase" style={estilos.valorFicha}>{valor}</Texto>
          </View>)}
      </Secao>
      <Secao titulo="Saúde e cuidados">
        <View style={estilos.etiquetas}>
          {saude.map(([rotulo, realizada]) => <View key={rotulo} style={[estilos.cuidado, { backgroundColor: realizada ? tema.fundoPositivo : tema.fundo }]}>
            <Icone nome={realizada ? 'check-circle-outline' : 'minus-circle-outline'} tamanho={19} cor={realizada ? tema.positivo : tema.secundario} />
            <Texto tipo="enfase" style={estilos.textoPequeno}>{rotulo}</Texto>
            <Texto style={[estilos.textoPequeno, { color: realizada ? tema.positivo : tema.secundario }]}>{realizada ? 'Realizada' : 'Não realizada'}</Texto>
          </View>)}
        </View>
        {!!dados.special_needs && <View style={estilos.identidade}>
          <Texto tipo="enfase">Cuidados especiais</Texto><Paragrafo>{dados.special_needs}</Paragrafo>
        </View>}
      </Secao>
      <Secao titulo="Responsável pela adoção">
        <View style={estilos.responsavel}>
          <View style={[estilos.avatar, { backgroundColor: tema.suave }]}>
            <Icone nome={dados.guardian_type === 'ngo' ? 'home-heart' : 'account-outline'} cor={tema.sobreSuave} />
          </View>
          <View style={estilos.dadosResponsavel}>
            <Texto tipo="enfase" style={estilos.nomeResponsavel}>{responsavel.dados?.nome || dados.guardian_name}</Texto>
            {responsavel.dados?.verificado && <View style={estilos.emLinha}>
              <Icone nome="check-decagram" tamanho={15} cor={tema.positivo} />
              <Texto style={[estilos.textoPequeno, { color: tema.positivo }]}>Responsável verificado</Texto>
            </View>}
          </View>
        </View>
        {!!responsavel.dados?.apresentacao && <Paragrafo>{responsavel.dados.apresentacao}</Paragrafo>}
        {dados.status !== 'adopted' && <Botao rotulo="Conversar sobre o animal" icone="message-outline" secundario
          acao={() => void envio.executar(() => conversar(dados))} desativado={envio.ocupado} />}
      </Secao>
    </ScrollView>
  </SafeAreaView>;
}

const estilos = StyleSheet.create({
  tela: { flex: 1 },
  topo: { borderBottomWidth: StyleSheet.hairlineWidth },
  barra: { width: '100%', maxWidth: 600, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 6 },
  voltar: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44, marginRight: 'auto', paddingRight: 8 },
  retorno: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: 16, paddingBottom: 8 },
  pagina: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: 16, paddingBottom: 32, gap: 16 },
  galeria: { gap: 8 },
  capa: { aspectRatio: 4 / 3, width: '100%', borderRadius: 24, overflow: 'hidden' },
  situacao: { position: 'absolute', top: 12, left: 12, right: 12 },
  miniaturas: { gap: 8 },
  miniatura: { width: 64, height: 52, padding: 2, borderRadius: 13, borderWidth: 2 },
  imagemMiniatura: { width: '100%', height: '100%', borderRadius: 9 },
  resumo: { gap: 14, paddingHorizontal: 2, marginBottom: 4 },
  identidade: { gap: 4 },
  especie: { fontSize: 12, lineHeight: 18, textTransform: 'uppercase', letterSpacing: 1.2 },
  nome: { fontSize: 36, lineHeight: 46 },
  emLinha: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  local: { fontSize: 13, lineHeight: 19, flexShrink: 1 },
  etiquetas: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  etiqueta: { flexDirection: 'row', alignItems: 'center', maxWidth: '100%', gap: 5, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  textoPequeno: { fontSize: 12, lineHeight: 18, flexShrink: 1 },
  destaque: { borderLeftWidth: 3, paddingLeft: 12, paddingVertical: 2 },
  paragrafo: { fontSize: 14, lineHeight: 23 },
  secao: { padding: 16, borderRadius: 22, borderWidth: 1, gap: 12 },
  tituloSecao: { fontSize: 22, lineHeight: 30 },
  linhaFicha: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10 },
  rotuloFicha: { flex: 1, fontSize: 13, lineHeight: 19 },
  valorFicha: { flex: 1.2, fontSize: 13, lineHeight: 19, textAlign: 'right' },
  cuidado: { flexGrow: 1, flexBasis: 90, alignItems: 'flex-start', padding: 10, borderRadius: 12, gap: 3 },
  responsavel: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  dadosResponsavel: { flex: 1, gap: 3 },
  nomeResponsavel: { fontSize: 16, lineHeight: 23 },
});
