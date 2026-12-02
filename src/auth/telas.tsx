import { useRef, useState, type ReactNode } from 'react';
import { Image, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Botao, Texto, Titulo, usarTema } from '../interface';
import { fontes } from '../tema';
import { recuperacao } from '../services/supabase/cliente';
import { cadastroInicial, formatarNascimento, validarCadastro, validarSenha } from './formulario';
import { formatCPF, formatPhone, isValidEmail } from './regrasCadastro';
import { cadastrar, entrar, mensagemErro, recuperarSenha } from './servico';

export type RotasAuth = {
  Login: { email?: string; aviso?: string } | undefined;
  Cadastro: undefined;
  CadastroGuardiao: undefined;
  Recuperar: { email: string };
  ConferirEmail: { email: string; finalidade: 'cadastro' | 'recuperacao' };
};
type Tela<R extends keyof RotasAuth> = NativeStackScreenProps<RotasAuth, R>;

export function PaginaConta({ titulo, descricao, children }: { titulo: string; descricao?: string; children: ReactNode }) {
  const tema = usarTema();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tema.fundo }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={estilos.rolagem}>
          <View style={estilos.conteudo}>
            <View style={estilos.marca}>
              <Image source={require('../../assets/marca.png')} style={estilos.logo} />
              <Texto tipo="enfase">Connect<Texto tipo="enfase" style={{ color: tema.primario }}>Pet</Texto></Texto>
            </View>
            <Titulo style={estilos.titulo}>{titulo}</Titulo>
            {!!descricao && <Texto style={{ color: tema.secundario }}>{descricao}</Texto>}
            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Campo({ rotulo, ...props }: TextInputProps & { rotulo: string }) {
  const tema = usarTema();
  return (
    <View style={estilos.campo}>
      <Texto tipo="enfase">{rotulo}</Texto>
      <TextInput accessibilityLabel={rotulo} autoCapitalize="none" placeholderTextColor={tema.secundario}
        style={[estilos.entrada, { backgroundColor: tema.superficie, color: tema.texto, borderColor: tema.borda }]} {...props} />
    </View>
  );
}

function CampoEmail(props: Pick<TextInputProps, 'value' | 'onChangeText'>) {
  return <Campo rotulo="E-mail" keyboardType="email-address" autoComplete="email" autoCorrect={false} {...props} />;
}

export function Aviso({ texto }: { texto?: string }) {
  const tema = usarTema();
  return texto ? <Texto accessibilityRole="alert" accessibilityLiveRegion="polite"
    style={[estilos.aviso, { backgroundColor: tema.suave, color: tema.sobreSuave }]}>{texto}</Texto> : null;
}

export function useEnvio() {
  const [ocupado, definirOcupado] = useState(false);
  const [erro, definirErro] = useState('');
  const trava = useRef(false);
  async function executar(acao: () => Promise<void>, erroValidacao?: string) {
    if (trava.current) return;
    definirErro(erroValidacao || '');
    if (erroValidacao) return;
    trava.current = true;
    definirOcupado(true);
    Keyboard.dismiss();
    try { await acao(); }
    catch (e) { definirErro(mensagemErro(e)); }
    finally { trava.current = false; definirOcupado(false); }
  }
  return { ocupado, erro, executar };
}

export function Login({ navigation, route }: Tela<'Login'>) {
  const [email, definirEmail] = useState(route.params?.email || '');
  const [senha, definirSenha] = useState('');
  const envio = useEnvio();
  function enviar() {
    const erro = !isValidEmail(email) ? 'Informe um e-mail válido.' : !senha ? 'Informe sua senha.' : '';
    void envio.executar(() => entrar(email, senha), erro);
  }
  return <PaginaConta titulo="Entrar no ConnectPet" descricao="Use a mesma conta que você usa no site.">
    <CampoEmail value={email} onChangeText={definirEmail} />
    <Campo rotulo="Senha" value={senha} onChangeText={definirSenha} autoComplete="current-password" secureTextEntry onSubmitEditing={enviar} />
    <Aviso texto={envio.erro || route.params?.aviso} />
    <Botao rotulo={envio.ocupado ? 'Entrando…' : 'Entrar'} acao={enviar} desativado={envio.ocupado} />
    <Botao rotulo="Esqueci minha senha" acao={() => navigation.navigate('Recuperar', { email })} secundario desativado={envio.ocupado} />
    <Botao rotulo="Criar conta de adotante" icone="account-plus-outline" acao={() => navigation.navigate('Cadastro')} secundario desativado={envio.ocupado} />
    <Botao rotulo="Criar conta de doador ou ONG" icone="paw" acao={() => navigation.navigate('CadastroGuardiao')} secundario desativado={envio.ocupado} />
  </PaginaConta>;
}

export function CadastroAdotante({ navigation }: Tela<'Cadastro'>) {
  const [dados, definir] = useState(cadastroInicial);
  const envio = useEnvio();
  function campo(nome: keyof typeof dados, formatar?: (texto: string) => string) {
    return { value: dados[nome], onChangeText: (texto: string) => definir(atual => ({ ...atual, [nome]: formatar ? formatar(texto) : texto })) };
  }
  function enviar() {
    void envio.executar(async () => {
      const sessao = await cadastrar(dados);
      if (!sessao) navigation.replace('ConferirEmail', { email: dados.email.trim(), finalidade: 'cadastro' });
    }, validarCadastro(dados));
  }
  return <PaginaConta titulo="Criar conta" descricao="Cadastre seu perfil de adotante. É preciso ter 18 anos completos.">
    <Campo rotulo="Nome completo" autoComplete="name" autoCapitalize="words" {...campo('nome')} />
    <Campo rotulo="Data de nascimento" placeholder="DD/MM/AAAA" keyboardType="number-pad" {...campo('nascimento', formatarNascimento)} />
    <Campo rotulo="CPF" keyboardType="number-pad" {...campo('cpf', formatCPF)} />
    <Campo rotulo="Telefone com DDD" keyboardType="phone-pad" autoComplete="tel" {...campo('telefone', formatPhone)} />
    <Campo rotulo="Profissão ou ocupação" autoCapitalize="words" {...campo('profissao')} />
    <Campo rotulo="Rede social (opcional)" placeholder="@perfil" autoCorrect={false} {...campo('redeSocial')} />
    <CampoEmail {...campo('email')} />
    <Campo rotulo="Senha" placeholder="De 6 a 64 caracteres" secureTextEntry autoComplete="new-password" {...campo('senha')} />
    <Campo rotulo="Confirmar senha" secureTextEntry autoComplete="new-password" {...campo('confirmacao')} onSubmitEditing={enviar} />
    <Aviso texto={envio.erro} />
    <Botao rotulo={envio.ocupado ? 'Criando conta…' : 'Criar minha conta'} acao={enviar} desativado={envio.ocupado} />
    <Botao rotulo="Voltar ao login" acao={() => navigation.goBack()} secundario desativado={envio.ocupado} />
  </PaginaConta>;
}

export function SolicitarRecuperacao({ navigation, route }: Tela<'Recuperar'>) {
  const [email, definirEmail] = useState(route.params.email);
  const envio = useEnvio();
  function enviar() {
    void envio.executar(async () => {
      await recuperarSenha(email);
      navigation.replace('ConferirEmail', { email: email.trim(), finalidade: 'recuperacao' });
    }, isValidEmail(email) ? '' : 'Informe um e-mail válido.');
  }
  return <PaginaConta titulo="Recuperar senha" descricao="Informe o e-mail da sua conta para receber o link de recuperação.">
    <CampoEmail value={email} onChangeText={definirEmail} />
    <Aviso texto={envio.erro} />
    <Botao rotulo={envio.ocupado ? 'Enviando…' : 'Enviar link'} acao={enviar} desativado={envio.ocupado} />
    <Botao rotulo="Voltar ao login" acao={() => navigation.goBack()} secundario desativado={envio.ocupado} />
  </PaginaConta>;
}

export function ConferirEmail({ navigation, route }: Tela<'ConferirEmail'>) {
  const { email, finalidade } = route.params;
  const instrucao = finalidade === 'cadastro'
    ? 'Confira a caixa de entrada de ' + email + ' e siga as instruções de confirmação.'
    : 'Se houver uma conta para ' + email + ', você receberá as instruções para escolher uma nova senha.';
  return <PaginaConta titulo="Confira seu e-mail" descricao={instrucao}>
    <Botao rotulo="Voltar ao login" acao={() => navigation.reset({ index: 0, routes: [{ name: 'Login', params: { email } }] })} />
  </PaginaConta>;
}

export function NovaSenha({ finalizar }: { finalizar: (alterada: boolean) => Promise<void> }) {
  const [senha, definirSenha] = useState('');
  const [confirmacao, confirmar] = useState('');
  const envio = useEnvio();
  function salvar() {
    void envio.executar(async () => {
      const { error } = await recuperacao.auth.updateUser({ password: senha });
      if (error) throw error;
      await finalizar(true);
    }, validarSenha(senha, confirmacao));
  }
  return <PaginaConta titulo="Escolha uma nova senha">
    <Campo rotulo="Nova senha" secureTextEntry autoComplete="new-password" value={senha} onChangeText={definirSenha} />
    <Campo rotulo="Confirmar nova senha" secureTextEntry autoComplete="new-password" value={confirmacao} onChangeText={confirmar} onSubmitEditing={salvar} />
    <Aviso texto={envio.erro} />
    <Botao rotulo={envio.ocupado ? 'Aguarde…' : 'Salvar nova senha'} desativado={envio.ocupado} acao={salvar} />
    <Botao rotulo="Cancelar" secundario desativado={envio.ocupado} acao={() => void envio.executar(() => finalizar(false))} />
  </PaginaConta>;
}

const estilos = StyleSheet.create({
  rolagem: { flexGrow: 1, justifyContent: 'center', paddingVertical: 28, paddingHorizontal: 22 },
  conteudo: { alignSelf: 'center', width: '100%', maxWidth: 440, gap: 14 },
  marca: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  logo: { width: 36, height: 36, borderRadius: 10 },
  titulo: { fontSize: 34, lineHeight: 42 },
  campo: { gap: 5 },
  entrada: { minHeight: 48, paddingHorizontal: 13, paddingVertical: 9, borderWidth: 1, borderRadius: 12, fontFamily: fontes.regular, fontSize: 16 },
  aviso: { borderRadius: 12, padding: 12 },
});
