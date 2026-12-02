import { PlayfairDisplay_700Bold } from '@expo-google-fonts/playfair-display/700Bold';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, useColorScheme, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ContextoTema } from './src/interface';
import PainelGuardiao from './src/guardiao/PainelGuardiao';
import AreaAdotante from './src/navigation/AreaAdotante';
import Raiz from './src/navigation/Raiz';
import { temas } from './src/tema';
import { PreferenciasAparelho, usarPreferencias } from './src/preferencias';

export default function App() {
  return <PreferenciasAparelho><Aplicativo /></PreferenciasAparelho>;
}

function Aplicativo() {
  const { dados, carregado } = usarPreferencias();
  const sistema = useColorScheme();
  const escuro = dados.aparencia === 'sistema' ? sistema === 'dark' : dados.aparencia === 'escuro';
  const tema = escuro ? temas.escuro : temas.claro;
  const [carregouFonte, erroFonte] = useFonts({
    PlayfairDisplay_700Bold, PlusJakartaSans_500Medium, PlusJakartaSans_700Bold, ...MaterialCommunityIcons.font,
  });
  return <SafeAreaProvider>
    <ContextoTema.Provider value={tema}>
      <StatusBar style={escuro ? 'light' : 'dark'} />
      {carregado && (carregouFonte || erroFonte)
        ? <Raiz>{perfil => perfil.role === 'guardian'
          ? <PainelGuardiao key={perfil.id} conta={perfil} />
          : <AreaAdotante key={perfil.id} conta={perfil} />}</Raiz>
        : <View style={{ flex: 1, justifyContent: 'center', backgroundColor: tema.fundo }}>
          <ActivityIndicator accessibilityLabel="Carregando ConnectPet" color={tema.primario} />
        </View>}
    </ContextoTema.Provider>
  </SafeAreaProvider>;
}
