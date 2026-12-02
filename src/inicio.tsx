import { useState } from 'react';
import { Image, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { especies, type Pet } from './catalogo';
import { FotoPet, Icone, Texto, Titulo, usarTema } from './interface';

export function CapaInicio({ guardiao = false, acao, rotulo, desativado = false }: {
  guardiao?: boolean; acao: () => void; rotulo: string; desativado?: boolean;
}) {
  const { width, fontScale } = useWindowDimensions();
  const empilhar = width < 350 || fontScale > 1.25;
  const fundo = guardiao ? '#F1E4D4' : '#DFEFFA';
  const tinta = guardiao ? '#462D21' : '#123C57';
  return <View style={[estilos.capa, { backgroundColor: fundo }]}>
    <View style={empilhar ? estilos.fotoEmpilhada : estilos.fotoLateral}>
      <Image accessible={false} source={guardiao ? require('../assets/bento.jpg') : require('../assets/pingo.jpg')}
        resizeMode="cover" style={estilos.imagem} />
      <LinearGradient pointerEvents="none" colors={[fundo, guardiao ? '#F1E4D400' : '#DFEFFA00']} locations={[0, 0.48]}
        start={{ x: 0, y: 1 }} end={empilhar ? { x: 0, y: 0 } : { x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
    </View>
    <View style={[estilos.textoCapa, !empilhar && estilos.colunaCapa]}>
      <View style={estilos.assunto}>
        <Icone nome={guardiao ? 'home-heart' : 'creation-outline'} cor={tinta} tamanho={17} />
        <Texto tipo="enfase" style={[estilos.sobretitulo, { color: tinta }]}>{guardiao ? 'Adoção' : 'Smart Match'}</Texto>
      </View>
      <Titulo style={[estilos.tituloCapa, { color: tinta }]}>{guardiao ? 'Um lar para cada pet' : 'Quem combina com você?'}</Titulo>
      <Texto style={[estilos.descricao, { color: tinta }]}>{guardiao ? 'Apresente um animal a quem quer adotar.' : 'Descubra os pets que combinam com a sua rotina.'}</Texto>
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: desativado }} disabled={desativado} onPress={acao}
        style={({ pressed }) => [estilos.botaoCapa, { backgroundColor: tinta, opacity: desativado ? 0.5 : pressed ? 0.85 : 1 }]}>
        <Texto tipo="enfase" style={estilos.rotuloCapa}>{rotulo}</Texto><Icone nome="arrow-right" cor="#FFFFFF" tamanho={17} />
      </Pressable>
    </View>
  </View>;
}

export function HistoriaPet({ pet, abrir }: { pet: Pet; abrir: () => void }) {
  const tema = usarTema();
  return <Pressable accessibilityRole="button" accessibilityLabel={'Conhecer ' + pet.name} onPress={abrir}
    style={({ pressed }) => [estilos.historia, { borderColor: tema.borda, backgroundColor: tema.superficie, opacity: pressed ? 0.8 : 1 }]}>
    <FotoPet emLista foto={pet.photos?.[0]} style={estilos.retrato} />
    <View style={estilos.resumo}>
      <Texto tipo="enfase" style={[estilos.sobretitulo, { color: tema.sobreSuave }]}>{[especies[pet.species], pet.city].filter(Boolean).join(' · ')}</Texto>
      <Texto tipo="titulo" style={estilos.nome}>{pet.name}</Texto>
      {!!(pet.headline || pet.story) && <Texto numberOfLines={2} style={[estilos.descricao, { color: tema.secundario }]}>{pet.headline || pet.story}</Texto>}
    </View>
    <Icone nome="chevron-right" cor={tema.primario} tamanho={20} />
  </Pressable>;
}

const dicasAdotante = [
  ['O que perguntar ao guardião?', 'Pergunte como o pet reage a visitas, quanto tempo costuma passar sozinho e quais brincadeiras fazem parte do dia dele.'],
  ['Como preparar a chegada?', 'Escolha um canto tranquilo para descanso e combine com quem mora com você onde ficarão a água, a comida e os itens de higiene.'],
];
const dicasGuardiao = [
  ['Como escolher as fotos?', 'Fotografe na altura dos olhos do pet, com luz natural. Inclua uma foto do rosto e outra de corpo inteiro.'],
  ['O que contar sobre o pet?', 'Descreva um dia comum, as brincadeiras favoritas e como ele convive com pessoas e outros animais.'],
];

export function GuiaInicio({ guardiao = false }: { guardiao?: boolean }) {
  const tema = usarTema();
  const [aberta, abrir] = useState<string>();
  return <View style={[estilos.guia, { backgroundColor: tema.superficie, borderColor: tema.borda }]}>
    <View style={estilos.cabecalhoGuia}>
      <Icone nome="book-open-page-variant-outline" cor={tema.sobreSuave} />
      <Titulo style={estilos.tituloGuia}>{guardiao ? 'Guia do anúncio' : 'Antes de adotar'}</Titulo>
    </View>
    {(guardiao ? dicasGuardiao : dicasAdotante).map(([titulo, dica]) => <View key={titulo} style={{ borderTopWidth: StyleSheet.hairlineWidth, borderColor: tema.borda }}>
      <Pressable onPress={() => abrir(aberta === titulo ? undefined : titulo)} accessibilityRole="button" accessibilityState={{ expanded: aberta === titulo }}
        style={({ pressed }) => [estilos.pergunta, { opacity: pressed ? 0.7 : 1 }]}>
        <Texto tipo="enfase" style={{ flex: 1 }}>{titulo}</Texto><Icone nome={aberta === titulo ? 'minus' : 'plus'} cor={tema.primario} tamanho={19} />
      </Pressable>
      {aberta === titulo && <Texto style={[estilos.descricao, { paddingBottom: 14, color: tema.secundario }]}>{dica}</Texto>}
    </View>)}
  </View>;
}

const estilos = StyleSheet.create({
  capa: { borderRadius: 24, overflow: 'hidden' },
  fotoLateral: { position: 'absolute', right: 0, top: 0, bottom: 0, width: '48%' },
  fotoEmpilhada: { height: 160 },
  imagem: { width: '100%', height: '100%' },
  textoCapa: { padding: 20, gap: 9, alignItems: 'flex-start' },
  colunaCapa: { width: '58%', paddingRight: 4, minHeight: 220, justifyContent: 'center' },
  assunto: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  sobretitulo: { fontSize: 11, lineHeight: 17, letterSpacing: 1, textTransform: 'uppercase', flexShrink: 1 },
  tituloCapa: { fontSize: 30, lineHeight: 36 },
  descricao: { fontSize: 13, lineHeight: 20 },
  botaoCapa: { minHeight: 44, borderRadius: 22, paddingHorizontal: 13, paddingVertical: 8, marginTop: 3, flexDirection: 'row', gap: 6, alignItems: 'center' },
  rotuloCapa: { color: '#FFFFFF', fontSize: 13, flexShrink: 1 },
  historia: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 12, borderRadius: 20, borderWidth: 1 },
  retrato: { width: 76, height: 88, borderRadius: 13 },
  resumo: { flex: 1, minWidth: 0, gap: 3 },
  nome: { fontSize: 23, lineHeight: 30 },
  guia: { borderRadius: 20, paddingHorizontal: 16, borderWidth: 1 },
  cabecalhoGuia: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 13 },
  tituloGuia: { fontSize: 22, flex: 1 },
  pergunta: { minHeight: 48, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
});
