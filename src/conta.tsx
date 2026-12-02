import { useCallback, useEffect, useState } from 'react';
import { Aviso, Campo, useEnvio } from './auth/telas';
import { capitalizarNomeProprio, formatPhone, isValidPhone, validateFullName, validateSocialProfile } from './auth/regrasCadastro';
import { sair } from './auth/servico';
import { formatarNascimento, validarNascimento } from './auth/formulario';
import { colunasPet, type Pet } from './catalogo';
import { useConsulta } from './consulta';
import { Botao, Texto, Titulo } from './interface';
import { supabase } from './services/supabase/cliente';
import { EstadoConsulta, GrupoOpcoes } from './telas';

export type PerfilAdotante = {
  id: string; name: string; email: string; primary_phone: string | null;
  birth_date: string | null; cpf: string | null; rg: string | null;
  profession: string | null; social_media: string | null; has_children: boolean | null;
  species_preference: 'dog' | 'cat' | 'both' | null; size_preference: Pet['size'] | 'any' | null;
};

export async function obterPerfil(id: string) {
  const { data, error } = await supabase.from('profiles')
    .select('id,name,email,primary_phone,birth_date,cpf,rg,profession,social_media,has_children,species_preference,size_preference')
    .eq('id', id).single();
  if (error) throw error;
  return data as PerfilAdotante;
}

export async function listarFavoritos(id: string) {
  const pets: Pet[] = [];
  const lote = 100;
  for (let inicio = 0; ; inicio += lote) {
    const { data, error } = await supabase.from('favorites').select('id,pets(' + colunasPet + ')')
      .eq('user_id', id).order('created_at', { ascending: false }).order('id').range(inicio, inicio + lote - 1);
    if (error) throw error;
    for (const item of data as unknown as { pets: Pet | null }[]) if (item.pets) pets.push(item.pets);
    if (data.length < lote) return [...new Map(pets.map(pet => [pet.id, pet])).values()];
  }
}

export async function salvarFavorito(id: string, pet: string, salvar: boolean) {
  if (salvar) {
    const { error } = await supabase.from('favorites').upsert({ user_id: id, pet_id: pet },
      { onConflict: 'user_id,pet_id', ignoreDuplicates: true });
    if (error) throw error;
  } else {
    const { error } = await supabase.from('favorites').delete().eq('user_id', id).eq('pet_id', pet);
    if (error) throw error;
  }
}

export function TelaPerfil({ id, aoSalvar, abrirConversas }: { id: string; aoSalvar: () => void; abrirConversas: () => void }) {
  const perfil = useConsulta(useCallback(() => obterPerfil(id), [id]));
  const [formulario, editar] = useState<PerfilAdotante>();
  const [salvo, confirmar] = useState(false);
  const [nascimento, definirNascimento] = useState('');
  const envio = useEnvio();
  useEffect(() => { if (perfil.dados) editar(perfil.dados); }, [perfil.dados]);
  function definir<K extends keyof PerfilAdotante>(campo: K, valor: PerfilAdotante[K]) {
    confirmar(false);
    editar(atual => atual && { ...atual, [campo]: valor });
  }

  function salvar() {
    if (!formulario) return;
    const nome = capitalizarNomeProprio(formulario.name);
    const telefone = formulario.primary_phone || '';
    const social = formulario.social_media?.trim() || '';
    const dataNascimento = !formulario.birth_date && nascimento ? validarNascimento(nascimento) : undefined;
    const erro = dataNascimento?.erro || validateFullName(nome).error ||
      (!isValidPhone(telefone) ? 'Informe um telefone com DDD.' : validateSocialProfile(social).error);
    void envio.executar(async () => {
      const { data, error } = await supabase.from('profiles').update({
        name: nome, primary_phone: formatPhone(telefone), profession: capitalizarNomeProprio(formulario.profession || ''),
        social_media: social, has_children: formulario.has_children, species_preference: formulario.species_preference,
        size_preference: formulario.size_preference,
        ...(dataNascimento?.iso ? { birth_date: dataNascimento.iso } : {}),
      }).eq('id', id).select('birth_date').single();
      if (error || !data) throw error || new Error();
      editar(atual => atual && { ...atual, name: nome, primary_phone: formatPhone(telefone), birth_date: data.birth_date });
      confirmar(true);
      aoSalvar();
    }, erro);
  }

  return <>
    <Titulo>Meu perfil</Titulo>
    {!formulario && <EstadoConsulta {...perfil} />}
    {formulario && <>
      <Texto>{formulario.email}</Texto>
      <Campo rotulo="Nome completo" value={formulario.name} onChangeText={texto => definir('name', texto)} />
      {!formulario.birth_date && <Campo rotulo="Data de nascimento" placeholder="DD/MM/AAAA" keyboardType="number-pad"
        value={nascimento} onChangeText={texto => definirNascimento(formatarNascimento(texto))} />}
      <Campo rotulo="Telefone com DDD" keyboardType="phone-pad" value={formulario.primary_phone || ''}
        onChangeText={texto => definir('primary_phone', formatPhone(texto))} />
      <Campo rotulo="Profissão ou ocupação" value={formulario.profession || ''} onChangeText={texto => definir('profession', texto)} />
      <Campo rotulo="Rede social" value={formulario.social_media || ''} onChangeText={texto => definir('social_media', texto)} />
      <GrupoOpcoes titulo="Espécie de preferência" valor={formulario.species_preference || 'both'}
        opcoes={ [['both', 'Qualquer'], ['dog', 'Cães'], ['cat', 'Gatos']] } escolher={item => definir('species_preference', item)} />
      <GrupoOpcoes titulo="Porte de preferência" valor={formulario.size_preference || 'any'}
        opcoes={ [['any', 'Qualquer'], ['small', 'Pequeno'], ['medium', 'Médio'], ['large', 'Grande']] } escolher={item => definir('size_preference', item)} />
      <GrupoOpcoes titulo="Há crianças em casa?" valor={formulario.has_children === null ? '' : String(formulario.has_children)}
        opcoes={ [['true', 'Sim'], ['false', 'Não']] } escolher={item => definir('has_children', item === 'true')} />
      <Botao rotulo={envio.ocupado ? 'Aguarde…' : 'Salvar perfil'} acao={salvar} desativado={envio.ocupado} />
      {salvo && <Aviso texto="Perfil atualizado." />}
    </>}
    <Aviso texto={envio.erro} />
    <Botao rotulo="Conversas" icone="message-outline" secundario acao={abrirConversas} />
    <Botao rotulo="Sair da conta" icone="logout" secundario acao={() => void envio.executar(sair)} desativado={envio.ocupado} />
  </>;
}
