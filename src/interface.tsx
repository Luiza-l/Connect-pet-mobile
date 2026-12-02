import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ComponentProps, createContext, ReactNode, useContext, useState } from 'react';
import {
  Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextProps, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { especies, estados, portes, urlFoto, type Pet } from './catalogo';
import { fontes, temas } from './tema';
import { usarPreferencias } from './preferencias';

export const ContextoTema = createContext(temas.claro);
export const usarTema = () => useContext(ContextoTema);
export type NomeIcone = ComponentProps<typeof MaterialCommunityIcons>['name'];

export function FotoPet({ foto, style, emLista = false }: { foto?: string | null; style?: ComponentProps<typeof Image>['style']; emLista?: boolean }) {
  const tema = usarTema();
  const { dados } = usarPreferencias();
  const url = urlFoto(foto);
  const [falhou, definirFalha] = useState<string>();
  if (url && falhou !== url && !(emLista && dados.economizarDados)) return <Image source={{ uri: url }} style={style} resizeMode="cover" accessible={false} onError={() => definirFalha(url)} />;
  return <View style={[style, { backgroundColor: tema.trilho, justifyContent: 'center', alignItems: 'center' }]}>
    <Icone nome="paw" cor={tema.secundario} />
  </View>;
}

export function Icone({ nome, cor, tamanho = 22 }: { nome: NomeIcone; cor: string; tamanho?: number }) {
  return <MaterialCommunityIcons name={nome} color={cor} size={tamanho} accessible={false} />;
}

export function Texto({ style, tipo = 'regular', ...props }: TextProps & { tipo?: keyof typeof fontes }) {
  const tema = usarTema();
  return <Text {...props} style={[{ fontFamily: fontes[tipo], color: tema.texto }, style]} />;
}

export function Titulo({ children, style }: { children: ReactNode; style?: TextProps['style'] }) {
  return <Texto tipo="titulo" accessibilityRole="header" style={[estilos.titulo, style]}>{children}</Texto>;
}

export function Botao({
  rotulo, acao, icone, secundario = false, desativado = false,
}: { rotulo: string; acao: () => void; icone?: NomeIcone; secundario?: boolean; desativado?: boolean }) {
  const tema = usarTema();
  const cor = secundario ? tema.sobreSuave : tema.sobrePrimario;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityState={{ disabled: desativado }}
      disabled={desativado}
      onPress={acao}
      style={({ pressed }) => [
        estilos.botao,
        { backgroundColor: secundario ? tema.suave : tema.primario, opacity: desativado ? 0.45 : pressed ? 0.8 : 1 },
      ]}
    >
      <Texto tipo="enfase" style={[estilos.rotulo, { color: cor }]}>{rotulo}</Texto>
      {icone && <Icone nome={icone} cor={cor} tamanho={20} />}
    </Pressable>
  );
}

export function BotaoIcone({
  icone, rotulo, acao, cor, fundo, selecionado, desativado = false,
}: { icone: NomeIcone; rotulo: string; acao: () => void; cor?: string; fundo?: string; selecionado?: boolean; desativado?: boolean }) {
  const tema = usarTema();
  return (
    <Pressable
      onPress={acao}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityState={{ selected: selecionado, disabled: desativado }}
      aria-pressed={selecionado}
      disabled={desativado}
      style={({ pressed }) => [estilos.botaoIcone, { backgroundColor: fundo ?? tema.superficie, opacity: desativado ? 0.45 : pressed ? 0.75 : 1 }]}
    >
      <Icone nome={icone} cor={cor ?? tema.texto} />
    </Pressable>
  );
}

export function Opcao({ rotulo, ativa, acao, icone }: { rotulo: string; ativa: boolean; acao: () => void; icone?: NomeIcone }) {
  const tema = usarTema();
  const cor = ativa ? tema.sobreSuave : tema.secundario;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityState={{ selected: ativa }}
      onPress={acao}
      style={({ pressed }) => [
        estilos.opcao,
        { backgroundColor: ativa ? tema.suave : tema.superficie, borderColor: ativa ? tema.primario : tema.borda, opacity: pressed ? 0.75 : 1 },
      ]}
    >
      {icone && <Icone nome={icone} cor={cor} tamanho={19} />}
      <Texto tipo="enfase" style={[estilos.opcaoTexto, { color: cor }]}>{rotulo}</Texto>
    </Pressable>
  );
}

export function SeloSituacao({ status }: { status: Pet['status'] }) {
  const tema = usarTema();
  const cores = {
    available: [tema.fundoPositivo, tema.positivo],
    in_process: [tema.fundoEmProcesso, tema.emProcesso],
    adopted: [tema.trilho, tema.secundario],
  };
  const [fundo, cor] = cores[status];
  return <View style={[estilos.selo, { backgroundColor: fundo }]}>
    <View style={[estilos.ponto, { backgroundColor: cor }]} />
    <Texto tipo="enfase" style={[estilos.textoSelo, { color: cor }]}>{estados[status]}</Texto>
  </View>;
}

export function CardPet({
  pet, favorito, abrir, alternarFavorito, compacto = false,
}: { pet: Pet; favorito: boolean; abrir: () => void; alternarFavorito?: () => void; compacto?: boolean }) {
  const tema = usarTema();
  const dados = [especies[pet.species], pet.approximate_age, portes[pet.size]].filter(Boolean).join(' · ');
  const local = [pet.city, pet.state].filter(Boolean).join(', ');
  return (
    <View style={[estilos.card, compacto && estilos.preencher, { backgroundColor: tema.superficie, borderColor: tema.borda }]}>
      <Pressable
        accessible
        accessibilityRole="button"
        accessibilityLabel={[pet.name, dados, local, pet.guardian_name, estados[pet.status]].filter(Boolean).join(', ')}
        accessibilityHint="Abre os detalhes do pet"
        onPress={abrir}
        style={({ pressed }) => [compacto && estilos.preencher, { opacity: pressed ? 0.86 : 1 }]}
      >
        <View>
          <FotoPet emLista foto={pet.photos?.[0]} style={[estilos.fotoCard, compacto && estilos.fotoCompacta]} />
          {compacto && <View style={estilos.seloCard}><SeloSituacao status={pet.status} /></View>}
        </View>
        <View style={[estilos.corpoCard, compacto && estilos.preencher]}>
          <Texto tipo="titulo" numberOfLines={compacto ? 2 : undefined} style={estilos.nomeCard}>{pet.name}</Texto>
          {!!dados && <Texto style={[compacto && estilos.metaCard, { color: tema.secundario }]}>{dados}</Texto>}
          {!!pet.guardian_name && <Texto tipo="enfase" numberOfLines={compacto ? 1 : undefined} style={compacto && estilos.metaCard}>{pet.guardian_name}</Texto>}
          {!!local && <View style={[estilos.localCard, compacto && { marginTop: 'auto', paddingTop: 6 }]}>
            {compacto && <Icone nome="map-marker-outline" cor={tema.primario} tamanho={15} />}
            <Texto numberOfLines={compacto ? 2 : undefined} style={[compacto && estilos.metaCard, { color: tema.secundario, flexShrink: 1 }]}>{local}</Texto>
          </View>}
          {!compacto && pet.status !== 'available' && <Texto style={{ color: tema.sobreSuave }}>{estados[pet.status]}</Texto>}
        </View>
      </Pressable>
      {alternarFavorito && <View style={estilos.favorito}>
        <BotaoIcone
          icone={favorito ? 'heart' : 'heart-outline'}
          rotulo={favorito ? 'Remover ' + pet.name + ' dos favoritos' : 'Salvar ' + pet.name + ' nos favoritos'}
          acao={alternarFavorito}
          selecionado={favorito}
          cor={favorito ? tema.favorito : '#102C45'}
          fundo={favorito ? tema.fundoFavorito : '#FFFFFF'}
        />
      </View>}
    </View>
  );
}

export function Folha({ titulo, fechar, children }: { titulo: string; fechar: () => void; children: ReactNode }) {
  const tema = usarTema();
  const { bottom } = useSafeAreaInsets();
  return (
    <Modal visible transparent animationType="slide" onRequestClose={fechar}>
      <View style={estilos.modal}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Fechar janela"
          style={[StyleSheet.absoluteFill, { backgroundColor: tema.mascara }]}
          onPress={fechar}
        />
        <View
          accessibilityViewIsModal
          style={[estilos.folha, { backgroundColor: tema.superficie, paddingBottom: Math.max(bottom, 16) }]}
        >
          <View style={estilos.cabecalhoFolha}>
            <Titulo style={estilos.flexivel}>{titulo}</Titulo>
            <BotaoIcone icone="close" rotulo="Fechar" acao={fechar} fundo={tema.trilho} />
          </View>
          <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={estilos.conteudoFolha}>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  titulo: { fontSize: 24, lineHeight: 32 },
  rotulo: { fontSize: 14, lineHeight: 20, textAlign: 'center', flexShrink: 1 },
  botao: { minHeight: 52, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  botaoIcone: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  opcao: { minHeight: 44, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 22, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  opcaoTexto: { fontSize: 13, flexShrink: 1 },
  card: { overflow: 'hidden', borderWidth: 1, borderRadius: 22, minWidth: 0 },
  preencher: { flexGrow: 1 },
  selo: { alignSelf: 'flex-start', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 20, paddingHorizontal: 9, paddingVertical: 4 },
  ponto: { width: 6, height: 6, borderRadius: 3 },
  textoSelo: { fontSize: 11, lineHeight: 16, flexShrink: 1 },
  seloCard: { position: 'absolute', bottom: 8, left: 8, right: 8 },
  fotoCompacta: { aspectRatio: 1.16, minHeight: 128 },
  metaCard: { fontSize: 12, lineHeight: 18 },
  localCard: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  flexivel: { flex: 1 },
  fotoCard: { width: '100%', aspectRatio: 1.22, backgroundColor: '#A6CBE1' },
  corpoCard: { padding: 12, gap: 4 },
  nomeCard: { fontSize: 21, lineHeight: 27 },
  favorito: { position: 'absolute', top: 10, right: 10 },
  modal: { flex: 1, justifyContent: 'flex-end' },
  folha: { width: '100%', maxWidth: 540, alignSelf: 'center', maxHeight: '88%', paddingHorizontal: 20, paddingTop: 16, borderTopLeftRadius: 30, borderTopRightRadius: 30 },
  cabecalhoFolha: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  conteudoFolha: { gap: 14, paddingTop: 10, paddingBottom: 5 },
});
