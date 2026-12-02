import { useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { Aviso } from './auth/telas';
import { Folha, Icone, Opcao, Texto, Titulo, usarTema, type NomeIcone } from './interface';
import { usarPreferencias, type Aparencia } from './preferencias';

const temasDisponiveis: [Aparencia, string, NomeIcone][] = [
  ['sistema', 'Sistema', 'cellphone'], ['claro', 'Claro', 'white-balance-sunny'], ['escuro', 'Escuro', 'weather-night'],
];

export function IdentidadePerfil({ nome, email, papel }: { nome: string; email: string; papel: string }) {
  const tema = usarTema();
  const partes = nome.trim().split(/\s+/);
  const iniciais = (partes[0].charAt(0) + (partes.length > 1 ? partes[partes.length - 1].charAt(0) : '')).toLocaleUpperCase('pt-BR');
  return <View style={[estilos.identidade, { backgroundColor: tema.suave }]}>
    <View style={[estilos.avatar, { backgroundColor: tema.sobreSuave }]}>
      <Texto tipo="titulo" style={{ color: tema.suave, fontSize: 24 }}>{iniciais}</Texto>
    </View>
    <View style={estilos.dados}>
      <Texto tipo="enfase" style={[estilos.papel, { color: tema.sobreSuave }]}>{papel}</Texto>
      <Titulo>{nome}</Titulo>
      <Texto selectable style={{ color: tema.secundario }}>{email}</Texto>
    </View>
  </View>;
}

export function AcaoPerfil({ titulo, descricao, icone, abrir }: {
  titulo: string; descricao?: string; icone: NomeIcone; abrir: () => void;
}) {
  const tema = usarTema();
  return <Pressable accessibilityRole="button" onPress={abrir}
    style={({ pressed }) => [estilos.linha, { borderColor: tema.borda, backgroundColor: pressed ? tema.suave : tema.superficie }]}>
    <View style={[estilos.icone, { backgroundColor: tema.suave }]}><Icone nome={icone} cor={tema.sobreSuave} /></View>
    <View style={estilos.dados}>
      <Texto tipo="enfase">{titulo}</Texto>
      {!!descricao && <Texto style={[estilos.descricao, { color: tema.secundario }]}>{descricao}</Texto>}
    </View>
    <Icone nome="chevron-right" cor={tema.secundario} tamanho={20} />
  </Pressable>;
}

export function ConfiguracoesPerfil() {
  const tema = usarTema();
  const { dados, alterar, erro } = usarPreferencias();
  const [aberta, abrir] = useState(false);
  return <>
    <AcaoPerfil titulo="Configurações" descricao="Aparência e uso de dados" icone="cog-outline" abrir={() => abrir(true)} />
    {aberta && <Folha titulo="Configurações" fechar={() => abrir(false)}>
      <Texto style={{ color: tema.secundario }}>Suas escolhas ficam salvas neste aparelho.</Texto>
      <Texto tipo="enfase">Aparência do app</Texto>
      <View style={estilos.opcoes}>{temasDisponiveis.map(([valor, rotulo, icone]) =>
        <Opcao key={valor} rotulo={rotulo} icone={icone} ativa={dados.aparencia === valor} acao={() => alterar({ aparencia: valor })} />)}</View>
      <View style={[estilos.dadosMoveis, { borderColor: tema.borda }]}>
        <View style={estilos.dados}>
          <Texto tipo="enfase">Economizar dados</Texto>
          <Texto style={[estilos.descricao, { color: tema.secundario }]}>Oculta as fotos dos animais nas listas. Abra um anúncio para ver as fotos.</Texto>
        </View>
        <Switch accessibilityLabel="Economizar dados" value={dados.economizarDados}
          onValueChange={economizarDados => alterar({ economizarDados })} trackColor={{ true: tema.primario }} />
      </View>
      <Aviso texto={erro} />
    </Folha>}
  </>;
}

const estilos = StyleSheet.create({
  identidade: { padding: 20, borderRadius: 22, flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { minWidth: 56, minHeight: 56, padding: 7, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  dados: { flex: 1, minWidth: 0, gap: 3 },
  papel: { fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase' },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13, borderRadius: 17, borderWidth: 1 },
  icone: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  descricao: { fontSize: 13, lineHeight: 20 },
  opcoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  dadosMoveis: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, paddingTop: 16, marginVertical: 4 },
});
