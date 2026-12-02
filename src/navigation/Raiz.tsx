import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, AppState, Platform } from 'react-native';
import * as ExpoLinking from 'expo-linking';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Botao, usarTema } from '../interface';
import { Aviso, CadastroAdotante, ConferirEmail, Login, NovaSenha, PaginaConta, SolicitarRecuperacao, useEnvio, type RotasAuth } from '../auth/telas';
import { identificarRetorno } from '../auth/retorno';
import CadastroGuardiao from '../guardiao/CadastroGuardiao';
import { sair } from '../auth/servico';
import { baseRetorno, recuperacao, supabase } from '../services/supabase/cliente';

export type Perfil = { id: string; name: string; role: 'adopter' | 'guardian'; email: string };
const Pilha = createNativeStackNavigator<RotasAuth>();
type EstadoLink = 'normal' | 'validando' | 'invalido' | 'novaSenha' | 'alterada';

function Carregando() {
  const tema = usarTema();
  return <PaginaConta titulo="Carregando sua conta"><ActivityIndicator accessibilityLabel="Carregando" color={tema.primario} /></PaginaConta>;
}

export default function Raiz({ children }: { children: (perfil: Perfil) => ReactNode }) {
  const [id, definirId] = useState<string | null | undefined>(undefined);
  const [perfil, definirPerfil] = useState<Perfil | null>(null);
  const [erroPerfil, definirErroPerfil] = useState('');
  const [tentativa, tentar] = useState(0);
  const [link, definirLink] = useState<EstadoLink>('normal');
  const [inicialLido, marcarLido] = useState(false);
  const ultimoLink = useRef('');
  const envio = useEnvio();

  useEffect(() => {
    let ativo = true;
    const { data } = supabase.auth.onAuthStateChange((_evento, sessao) => {
      if (ativo) definirId(sessao?.user.id ?? null);
    });
    function atualizarRenovacao(estado: string) {
      if (estado === 'active') void supabase.auth.startAutoRefresh();
      else void supabase.auth.stopAutoRefresh();
    }
    const ciclo = Platform.OS === 'web' ? undefined : AppState.addEventListener('change', atualizarRenovacao);
    if (Platform.OS !== 'web' && AppState.currentState) atualizarRenovacao(AppState.currentState);
    return () => {
      ativo = false;
      data.subscription.unsubscribe();
      ciclo?.remove();
      if (Platform.OS !== 'web') void supabase.auth.stopAutoRefresh();
    };
  }, []);

  useEffect(() => {
    let ativo = true;
    let versao = 0;
    async function receber(endereco: string | null) {
      if (!endereco || !ativo || endereco === ultimoLink.current) return;
      const retorno = identificarRetorno(endereco, baseRetorno);
      if (!retorno) return;
      ultimoLink.current = endereco;
      const atual = ++versao;
      definirLink('validando');
      try {
        if (retorno.invalido || !retorno.codigo) throw new Error();
        const cliente = retorno.finalidade === 'recuperar' ? recuperacao : supabase;
        const { data, error } = await cliente.auth.exchangeCodeForSession(retorno.codigo, { flowId: retorno.fluxo });
        if (error || !data.session) throw new Error();
        if (retorno.finalidade === 'recuperar' && (!('redirectType' in data) || data.redirectType !== 'recovery')) throw new Error();
        if (ativo && versao === atual) definirLink(retorno.finalidade === 'recuperar' ? 'novaSenha' : 'normal');
      } catch {
        if (ativo && versao === atual) definirLink('invalido');
      }
    }
    const evento = ExpoLinking.addEventListener('url', ({ url }) => { void receber(url); });
    ExpoLinking.getInitialURL().then(receber).catch(() => {
      if (ativo) definirLink('invalido');
    }).finally(() => { if (ativo) marcarLido(true); });
    return () => { ativo = false; evento.remove(); };
  }, []);

  useEffect(() => {
    let ativo = true;
    definirPerfil(null);
    definirErroPerfil('');
    if (id) {
      async function carregar() {
        try {
          const { data, error } = await supabase.from('profiles').select('id,name,email,role').eq('id', id!).maybeSingle();
          if (!ativo) return;
          if (error) throw error;
          if (!data || (data.role !== 'adopter' && data.role !== 'guardian')) {
            definirErroPerfil('O perfil desta conta não foi localizado. Tente novamente ou entre em contato com o suporte.');
          } else definirPerfil(data as Perfil);
        } catch {
          if (ativo) definirErroPerfil('Confira sua conexão para carregar o perfil.');
        }
      }
      void carregar();
    }
    return () => { ativo = false; };
  }, [id, tentativa]);

  if (!inicialLido || link === 'validando' || id === undefined) return <Carregando />;
  if (link === 'novaSenha') return <NovaSenha finalizar={async alterada => {
    // Descarta o cliente temporário mesmo quando a rede já caiu após salvar a senha.
    await recuperacao.auth.signOut({ scope: 'local' }).finally(() => definirLink(alterada ? 'alterada' : 'normal'));
  }} />;
  if (link === 'invalido' || link === 'alterada') return <PaginaConta
    titulo={link === 'alterada' ? 'Senha atualizada' : 'Link indisponível'}
    descricao={link === 'alterada' ? 'Sua nova senha já pode ser usada.' : 'Abra o link mais recente no aparelho onde você fez o pedido ou solicite um novo e-mail.'}>
    <Botao rotulo="Continuar" acao={() => definirLink('normal')} />
  </PaginaConta>;
  if (!id) return <NavigationContainer><Pilha.Navigator screenOptions={{ headerShown: false }}>
    <Pilha.Screen name="Login" component={Login} />
    <Pilha.Screen name="Cadastro" component={CadastroAdotante} />
    <Pilha.Screen name="CadastroGuardiao" component={CadastroGuardiao} />
    <Pilha.Screen name="Recuperar" component={SolicitarRecuperacao} />
    <Pilha.Screen name="ConferirEmail" component={ConferirEmail} />
  </Pilha.Navigator></NavigationContainer>;
  if (erroPerfil) return <PaginaConta titulo="Perfil indisponível" descricao={erroPerfil}>
    <Botao rotulo="Tentar novamente" acao={() => tentar(valor => valor + 1)} />
    <Aviso texto={envio.erro} />
    <Botao rotulo="Sair" acao={() => void envio.executar(sair)} secundario desativado={envio.ocupado} />
  </PaginaConta>;
  if (!perfil || perfil.id !== id) return <Carregando />;
  return children(perfil);
}
