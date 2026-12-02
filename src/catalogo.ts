import { supabase } from './services/supabase/cliente';
import { site } from './auth/retorno';

export const especies = { dog: 'Cão', cat: 'Gato' };
export const portes = { small: 'Pequeno', medium: 'Médio', large: 'Grande' };
export const idades = { puppy: 'Filhote', young: 'Jovem', adult: 'Adulto', senior: 'Idoso' };
export const sexos = { male: 'Macho', female: 'Fêmea' };
export const energias = { calm: 'Tranquila', moderate: 'Moderada', high: 'Alta' };
export const estados = { available: 'Disponível', in_process: 'Em processo', adopted: 'Adotado' };
type Convivencia = 'yes' | 'no' | 'unknown';

export type Pet = {
  id: string; name: string; species: keyof typeof especies; size: keyof typeof portes;
  approximate_age: string; age_category: keyof typeof idades; sex: keyof typeof sexos;
  status: keyof typeof estados; photos: string[]; city: string | null; state: string | null;
  neighborhood: string | null; guardian_id: string; guardian_name: string; guardian_type: 'individual' | 'ngo';
  breed: string; headline: string | null; story: string | null; temperament: string[];
  temperament_description: string | null; energy_level: keyof typeof energias;
  compatible_with_children: Convivencia; compatible_with_dogs: Convivencia; compatible_with_cats: Convivencia;
  special_needs: string | null; vaccinated: boolean; castrated: boolean; dewormed: boolean;
};

export type Filtros = {
  nome: string; especie: '' | Pet['species']; porte: '' | Pet['size'];
  idade: '' | Pet['age_category']; sexo: '' | Pet['sex'];
};
export const filtrosIniciais: Filtros = { nome: '', especie: '', porte: '', idade: '', sexo: '' };
export const tamanhoPagina = 18;
export const colunasPet = 'id,name,species,size,approximate_age,age_category,sex,status,photos,city,state,neighborhood,guardian_id,guardian_name,guardian_type,breed,headline,story,temperament,temperament_description,energy_level,compatible_with_children,compatible_with_dogs,compatible_with_cats,special_needs,vaccinated,castrated,dewormed';

export function urlFoto(valor?: string | null) {
  const url = valor?.trim();
  if (url?.startsWith('/') && !url.startsWith('//')) return site + url;
  return url?.startsWith('https://') ? url : undefined;
}

export async function listarPets(filtros: Filtros, inicio = 0, limite = tamanhoPagina, disponiveis = false) {
  let consulta = supabase.from('pets').select(colunasPet)
    .in('status', disponiveis ? ['available'] : ['available', 'in_process']);
  const nome = filtros.nome.trim();
  if (nome) consulta = consulta.ilike('name', '%' + nome.replace(/[\\%_]/g, '\\$&') + '%');
  if (filtros.especie) consulta = consulta.eq('species', filtros.especie);
  if (filtros.porte) consulta = consulta.eq('size', filtros.porte);
  if (filtros.idade) consulta = consulta.eq('age_category', filtros.idade);
  if (filtros.sexo) consulta = consulta.eq('sex', filtros.sexo);
  const { data, error } = await consulta.order('created_at', { ascending: false }).order('id').range(inicio, inicio + limite - 1);
  if (error) throw error;
  return data as Pet[];
}

export async function obterPet(id: string) {
  const { data, error } = await supabase.from('pets').select(colunasPet).eq('id', id).single();
  if (error) throw error;
  return data as Pet;
}

export async function obterResponsavel(id: string) {
  const { data, error } = await supabase.rpc('obter_perfil_publico_guardiao', { p_guardian_id: id });
  if (error) throw error;
  return (data?.[0] || null) as { nome: string; apresentacao: string | null; verificado: boolean; cidade: string | null; estado: string | null } | null;
}
