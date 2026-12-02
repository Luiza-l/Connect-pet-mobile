import { File } from 'expo-file-system';
import type { ImagePickerAsset } from 'expo-image-picker';
import { colunasPet, type Pet } from '../catalogo';
import { supabase } from '../services/supabase/cliente';

export type Guardiao = {
  id: string; name: string; email: string; guardian_type: Pet['guardian_type'];
  city: string | null; state: string | null; neighborhood: string | null; primary_phone: string | null;
};
export type Anuncio = Pet & { vaccination_details: string | null; updated_at: string };
export type DadosAnuncio = Pick<Anuncio, 'name' | 'species' | 'size' | 'approximate_age' | 'age_category' | 'sex' | 'status' |
  'breed' | 'headline' | 'story' | 'temperament' | 'temperament_description' | 'energy_level' |
  'compatible_with_children' | 'compatible_with_dogs' | 'compatible_with_cats' | 'special_needs' |
  'vaccinated' | 'castrated' | 'dewormed' | 'vaccination_details'>;
export type Foto = { url: string } | { id: string; asset: ImagePickerAsset };
export const maxFotos = 6;
export const maxBytes = 5 * 1024 * 1024;
const bucket = 'pet-photos';

export async function obterGuardiao(id: string) {
  const { data, error } = await supabase.from('profiles')
    .select('id,name,email,guardian_type,city,state,neighborhood,primary_phone').eq('id', id).eq('role', 'guardian').single();
  if (error) throw error;
  return data as Guardiao;
}

export async function listarAnuncios(id: string, limite: number) {
  const { data, error } = await supabase.from('pets').select(colunasPet + ',vaccination_details,updated_at')
    .eq('guardian_id', id).order('created_at', { ascending: false }).order('id').limit(limite + 1);
  if (error) throw error;
  return data as unknown as Anuncio[];
}

function tipoImagem(bytes: Uint8Array) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { extensao: 'jpg', mime: 'image/jpeg' };
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((valor, i) => bytes[i] === valor)) return { extensao: 'png', mime: 'image/png' };
  if (String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') {
    return { extensao: 'webp', mime: 'image/webp' };
  }
  return null;
}

export class ErroPainel extends Error {}

async function enviarFotos(id: string, fotos: Foto[], enviados: string[]) {
  const urls: string[] = [];
  for (const foto of fotos) {
    if ('url' in foto) { urls.push(foto.url); continue; }
    const arquivo = foto.asset.file ?? new File(foto.asset.uri);
    if (arquivo.size > maxBytes) throw new ErroPainel('Cada foto pode ter até 5 MB.');
    const dados = await arquivo.arrayBuffer();
    if (dados.byteLength > maxBytes) throw new ErroPainel('Cada foto pode ter até 5 MB.');
    const tipo = tipoImagem(new Uint8Array(dados, 0, Math.min(dados.byteLength, 12)));
    if (!tipo) throw new ErroPainel('Escolha fotos em JPG, PNG ou WebP.');
    const caminho = id + '/' + foto.id + '.' + tipo.extensao;
    const { error } = await supabase.storage.from(bucket).upload(caminho, dados, {
      contentType: tipo.mime, cacheControl: '31536000', upsert: true,
    });
    if (error) throw new ErroPainel('Não foi possível enviar uma foto. Confira a conexão e tente novamente.');
    enviados.push(caminho);
    urls.push(supabase.storage.from(bucket).getPublicUrl(caminho).data.publicUrl);
  }
  return urls;
}

async function removerArquivos(caminhos: string[]) {
  if (caminhos.length) await supabase.storage.from(bucket).remove(caminhos).catch(() => {});
}

function caminhosFotos(id: string, fotos: string[]) {
  const pasta = id + '/';
  const base = supabase.storage.from(bucket).getPublicUrl(pasta).data.publicUrl;
  return fotos.flatMap(url => typeof url === 'string' && url.startsWith(base) ? [pasta + url.slice(base.length)] : []);
}

export async function salvarAnuncio(guardiao: Guardiao, id: string, dados: DadosAnuncio, fotos: Foto[], anterior?: Anuncio) {
  if (!anterior && (!guardiao.city?.trim() || !guardiao.state?.trim())) {
    throw new ErroPainel('Preencha a cidade e o estado no painel antes de publicar.');
  }
  const enviados: string[] = [];
  let fotosPublicadas: string[];
  try {
    fotosPublicadas = await enviarFotos(guardiao.id, fotos, enviados);
  } catch (erro) {
    await removerArquivos(enviados);
    throw erro;
  }
  const registro = { ...dados, photos: fotosPublicadas };
  const resposta = anterior
    ? await supabase.from('pets').update(registro).eq('id', id).eq('guardian_id', guardiao.id)
      .eq('updated_at', anterior.updated_at).select('id').maybeSingle()
    : await supabase.from('pets').insert({
      ...registro, id, guardian_id: guardiao.id, guardian_name: guardiao.name, guardian_type: guardiao.guardian_type,
      guardian_phone: guardiao.primary_phone, guardian_email: guardiao.email, city: guardiao.city,
      state: guardiao.state, neighborhood: guardiao.neighborhood,
    }).select('id').single();

  if (!resposta.data) {
    // Se a resposta se perder, só remove arquivos depois de verificar o registro.
    const atual = await supabase.from('pets').select('photos').eq('id', id).eq('guardian_id', guardiao.id).maybeSingle();
    const corresponde = atual.data && JSON.stringify(atual.data.photos) === JSON.stringify(fotosPublicadas);
    if (resposta.error && !atual.error && corresponde && !anterior) return;
    if (!atual.error) await removerArquivos(enviados.filter(caminho => !caminhosFotos(guardiao.id, atual.data?.photos || []).includes(caminho)));
    if (!resposta.error) throw new ErroPainel('O anúncio mudou desde que foi aberto. Atualize a lista antes de editar novamente.');
    throw resposta.error;
  }
  const removidas = anterior?.photos.filter(url => !fotosPublicadas.includes(url)) || [];
  await removerArquivos(caminhosFotos(guardiao.id, removidas));
}

export async function excluirAnuncio(id: string, anuncio: Anuncio) {
  const { data, error } = await supabase.from('pets').delete().eq('id', anuncio.id).eq('guardian_id', id)
    .eq('updated_at', anuncio.updated_at).select('id').maybeSingle();
  if (error) throw error;
  if (!data) throw new ErroPainel('O anúncio mudou. Atualize a lista antes de excluir.');
  await removerArquivos(caminhosFotos(id, anuncio.photos));
}
