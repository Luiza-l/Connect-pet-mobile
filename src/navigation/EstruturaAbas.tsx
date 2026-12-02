import type { ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icone, Texto, usarTema, type NomeIcone } from '../interface';

type Aba<T extends string> = readonly [nome: T, icone: NomeIcone];

export function EstruturaAbas<T extends string>({ abas, ativa, selecionar, children }: {
  abas: readonly Aba<T>[]; ativa: T; selecionar: (aba: T) => void; children: ReactNode;
}) {
  const tema = usarTema();
  const area = useSafeAreaInsets();

  return <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: tema.fundo }}>
    <View style={estilos.cabecalho}>
      <View style={estilos.marca} accessible accessibilityLabel="ConnectPet">
        <Image source={require('../../assets/marca.png')} style={estilos.logo} />
        <Texto tipo="enfase" style={estilos.nome}>Connect<Texto tipo="enfase" style={{ color: tema.primario }}>Pet</Texto></Texto>
      </View>
    </View>
    {children}
    <View style={[estilos.rodape, { borderColor: tema.borda, backgroundColor: tema.superficie, paddingBottom: Math.max(area.bottom, 6) }]}>
      <View style={estilos.abas}>{abas.map(([nome, icone]) => {
        const selecionada = ativa === nome;
        const cor = selecionada ? tema.primario : tema.secundario;
        return <Pressable key={nome} accessibilityRole="tab" accessibilityLabel={nome} accessibilityState={{ selected: selecionada }}
          onPress={() => selecionar(nome)} style={({ pressed }) => [estilos.aba, { opacity: pressed ? 0.7 : 1 }]}>
          <View style={[estilos.iconeAba, { backgroundColor: selecionada ? tema.suave : 'transparent' }]}>
            <Icone nome={icone} cor={cor} tamanho={21} />
          </View>
          <Texto tipo={selecionada ? 'enfase' : 'regular'} style={[estilos.rotulo, { color: cor }]}>{nome}</Texto>
        </Pressable>;
      })}</View>
    </View>
  </SafeAreaView>;
}

export function ConteudoAba({ children }: { children: ReactNode }) {
  return <ScrollView style={{ flex: 1 }} contentContainerStyle={estilos.pagina} keyboardShouldPersistTaps="handled">
    {children}
  </ScrollView>;
}

const estilos = StyleSheet.create({
  cabecalho: { flexDirection: 'row', alignItems: 'center', minHeight: 58,
    paddingHorizontal: 17, width: '100%', maxWidth: 550, alignSelf: 'center' },
  marca: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logo: { width: 34, height: 34, borderRadius: 9 },
  nome: { fontSize: 18 },
  pagina: { gap: 14, width: '100%', maxWidth: 550, alignSelf: 'center', paddingHorizontal: 16, paddingBottom: 24 },
  rodape: { borderTopWidth: 1 },
  abas: { flexDirection: 'row', maxWidth: 550, width: '100%', alignSelf: 'center' },
  aba: { flex: 1, minHeight: 58, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2, paddingVertical: 4 },
  iconeAba: { borderRadius: 16, width: 42, height: 28, justifyContent: 'center', alignItems: 'center' },
  rotulo: { fontSize: 10, lineHeight: 14, textAlign: 'center' },
});
