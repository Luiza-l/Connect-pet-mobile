import { randomUUID } from 'expo-crypto';
import { launchImageLibraryAsync, UIImagePickerPreferredAssetRepresentationMode } from 'expo-image-picker';
import { useEffect, useRef, useState } from 'react';
import { Image, View } from 'react-native';
import { capitalizarNomeProprio } from '../auth/regrasCadastro';
import { Aviso, Campo, PaginaConta, useEnvio } from '../auth/telas';
import { energias, especies, estados, idades, portes, sexos } from '../catalogo';
import { Botao, FotoPet, Opcao, Texto, Titulo, usarTema } from '../interface';
import { GrupoOpcoes, opcoes } from '../telas';
import { ErroPainel, maxBytes, maxFotos, salvarAnuncio, type Anuncio, type DadosAnuncio, type Foto, type Guardiao } from './pets';
import { interpretarIdadePet, RACAS_POR_ESPECIE, TEMPERAMENTOS_PREDEFINIDOS, validarDescricoesPet, validarIdadePet,
  validarNomePet, validarRacaPet, validarTemperamentos, type UnidadeIdadePet } from './regrasPet';

const racaPadrao = RACAS_POR_ESPECIE.dog[0];
const padrao: DadosAnuncio = {
  name: '', species: 'dog', breed: racaPadrao, size: 'medium', sex: 'male', status: 'available',
  approximate_age: '', age_category: 'puppy', temperament: [], headline: '', story: '',
  temperament_description: '', energy_level: 'moderate', compatible_with_children: 'unknown',
  compatible_with_dogs: 'unknown', compatible_with_cats: 'unknown', vaccinated: false, castrated: false,
  dewormed: false, vaccination_details: '', special_needs: '',
};
const unidades: Record<UnidadeIdadePet, string> = { semanas: 'Semanas', meses: 'Meses', anos: 'Anos' };
const convivencia = { yes: 'Sim', no: 'Não', unknown: 'Não avaliada' };
const fotoEstilo = { width: '100%' as const, aspectRatio: 1.6, borderRadius: 14 };

export default function FormularioPet({ guardiao, anuncio, fechar, concluir, informarEnvio }: {
  guardiao: Guardiao; anuncio?: Anuncio; fechar: () => void; concluir: () => void; informarEnvio: (ocupado: boolean) => void;
}) {
  const tema = usarTema();
  const [dados, editar] = useState<DadosAnuncio>(anuncio || padrao);
  const [idade, editarIdade] = useState(() => interpretarIdadePet(anuncio?.approximate_age));
  const [fotos, definirFotos] = useState<Foto[]>(() => (anuncio?.photos || []).map(url => ({ url })));
  const [erro, definirErro] = useState('');
  const envio = useEnvio();
  const id = useRef(anuncio?.id);
  const selecao = useRef(false);
  const [escolhendo, definirEscolhendo] = useState(false);
  const faixa = validarIdadePet(idade.valor, idade.unidade);
  useEffect(() => {
    informarEnvio(envio.ocupado || escolhendo);
    return () => informarEnvio(false);
  }, [envio.ocupado, escolhendo, informarEnvio]);

  function definir<K extends keyof DadosAnuncio>(campo: K, valor: DadosAnuncio[K]) {
    editar(atual => ({ ...atual, [campo]: valor }));
  }

  async function selecionarFotos() {
    if (selecao.current || envio.ocupado || fotos.length >= maxFotos) return;
    selecao.current = true;
    definirEscolhendo(true);
    definirErro('');
    try {
      const selecaoFotos = await launchImageLibraryAsync({
        mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: maxFotos - fotos.length, quality: 0.85,
        preferredAssetRepresentationMode: UIImagePickerPreferredAssetRepresentationMode.Compatible,
      });
      if (selecaoFotos.canceled) return;
      const validas = selecaoFotos.assets.filter(asset => (asset.fileSize ?? asset.file?.size ?? 0) <= maxBytes);
      if (validas.length < selecaoFotos.assets.length) definirErro('Cada foto pode ter até 5 MB. As maiores não foram adicionadas.');
      definirFotos(atuais => [...atuais, ...validas.map(asset => ({ id: randomUUID(), asset }))].slice(0, maxFotos));
    } catch {
      definirErro('Não foi possível abrir a galeria. Confira o acesso às fotos.');
    } finally {
      selecao.current = false;
      definirEscolhendo(false);
    }
  }

  function salvar() {
    definirErro('');
    const name = capitalizarNomeProprio(dados.name);
    const breed = capitalizarNomeProprio(dados.breed);
    const headline = dados.headline?.trim() || '';
    const story = dados.story?.trim() || '';
    const temperament_description = dados.temperament_description?.trim() || '';
    const erroCampos = validarNomePet(name) || validarRacaPet(breed) || (!faixa.valida ? faixa.erro : undefined) ||
      validarTemperamentos(dados.temperament) || validarDescricoesPet(headline, story, temperament_description);
    if (erroCampos || !faixa.valida) { definirErro(erroCampos || 'Informe a idade aproximada.'); return; }

    void envio.executar(async () => {
      id.current ??= randomUUID();
      try {
        await salvarAnuncio(guardiao, id.current, {
          name, breed, headline, story, temperament_description, species: dados.species, sex: dados.sex, size: dados.size,
          approximate_age: faixa.idadeAproximada, age_category: faixa.categoria, status: dados.status,
          energy_level: dados.energy_level, compatible_with_children: dados.compatible_with_children,
          compatible_with_dogs: dados.compatible_with_dogs, compatible_with_cats: dados.compatible_with_cats,
          temperament: dados.temperament, vaccinated: dados.vaccinated, castrated: dados.castrated, dewormed: dados.dewormed,
          vaccination_details: dados.vaccination_details?.trim() || '', special_needs: dados.special_needs?.trim() || '',
        }, fotos, anuncio);
        concluir();
      } catch (falha) {
        if (falha instanceof ErroPainel) { definirErro(falha.message); return; }
        throw falha;
      }
    });
  }

  const escolhaConvivencia = (campo: 'compatible_with_children' | 'compatible_with_dogs' | 'compatible_with_cats', titulo: string) =>
    <GrupoOpcoes titulo={titulo} valor={dados[campo]} escolher={valor => definir(campo, valor)} opcoes={opcoes(convivencia)} />;
  const saude = (campo: 'vaccinated' | 'castrated' | 'dewormed', titulo: string) =>
    <GrupoOpcoes titulo={titulo} valor={String(dados[campo])} escolher={valor => definir(campo, valor === 'true')}
      opcoes={ [['true', 'Sim'], ['false', 'Não']] } />;
  const campoTexto = (campo: 'name' | 'breed' | 'headline' | 'story' | 'temperament_description' | 'special_needs' | 'vaccination_details',
    rotulo: string, limite: number, multiline = false) =>
    <Campo rotulo={rotulo} value={dados[campo] || ''} onChangeText={texto => definir(campo, texto)} maxLength={limite}
      editable={!envio.ocupado} autoCapitalize="sentences" multiline={multiline} />;

  return <PaginaConta titulo={anuncio ? 'Editar anúncio' : 'Adicionar pet'}
    descricao={guardiao.city && guardiao.state ? [guardiao.city, guardiao.state].join(', ') : undefined}>
    <Botao rotulo="Voltar" secundario icone="arrow-left" desativado={envio.ocupado || escolhendo} acao={fechar} />
    {campoTexto('name', 'Nome do animal', 50)}
    <GrupoOpcoes titulo="Espécie" valor={dados.species} escolher={valor => editar(atual => ({
      ...atual, species: valor, breed: RACAS_POR_ESPECIE[valor].includes(atual.breed) ? atual.breed : RACAS_POR_ESPECIE[valor][0],
    }))} opcoes={opcoes(especies)} />
    {campoTexto('breed', 'Raça', 50)}
    <GrupoOpcoes titulo="Porte" valor={dados.size} escolher={valor => definir('size', valor)} opcoes={opcoes(portes)} />
    <GrupoOpcoes titulo="Sexo" valor={dados.sex} escolher={valor => definir('sex', valor)} opcoes={opcoes(sexos)} />
    <Campo rotulo="Idade aproximada" keyboardType="number-pad" value={idade.valor} maxLength={3} editable={!envio.ocupado}
      onChangeText={valor => editarIdade(atual => ({ ...atual, valor: valor.replace(/\D/g, '') }))} />
    <GrupoOpcoes titulo="Unidade da idade" valor={idade.unidade} escolher={unidade => editarIdade(atual => ({ ...atual, unidade }))}
      opcoes={opcoes(unidades)} />
    {faixa.valida && <Texto style={{ color: tema.secundario }}>Faixa etária · {idades[faixa.categoria]}</Texto>}
    {anuncio && <GrupoOpcoes titulo="Situação do anúncio" valor={dados.status} escolher={valor => definir('status', valor)} opcoes={opcoes(estados)} />}
    <Titulo>Comportamento</Titulo>
    {campoTexto('headline', 'Frase de destaque', 120)}
    {campoTexto('story', 'História do animal (opcional)', 1000, true)}
    <Texto tipo="enfase">Características de temperamento</Texto>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {Array.from(new Set([...TEMPERAMENTOS_PREDEFINIDOS, ...dados.temperament])).map(item =>
        <Opcao key={item} rotulo={item} ativa={dados.temperament.includes(item)} acao={() => editar(atual => ({
          ...atual, temperament: atual.temperament.includes(item)
            ? atual.temperament.filter(valor => valor !== item)
            : atual.temperament.length < 6 ? [...atual.temperament, item] : atual.temperament,
        }))} />)}
    </View>
    {campoTexto('temperament_description', 'Como é o comportamento do pet?', 500, true)}
    <GrupoOpcoes titulo="Nível de energia" valor={dados.energy_level} escolher={valor => definir('energy_level', valor)} opcoes={opcoes(energias)} />
    {escolhaConvivencia('compatible_with_children', 'Convive bem com crianças?')}
    {escolhaConvivencia('compatible_with_dogs', 'Convive bem com cães?')}
    {escolhaConvivencia('compatible_with_cats', 'Convive bem com gatos?')}
    <Titulo>Saúde</Titulo>
    {saude('vaccinated', 'Vacinado?')}
    {saude('castrated', 'Castrado?')}
    {saude('dewormed', 'Vermifugado?')}
    {campoTexto('vaccination_details', 'Detalhes da vacinação (opcional)', 500, true)}
    {campoTexto('special_needs', 'Necessidades especiais (opcional)', 500, true)}
    <Titulo>Fotos</Titulo>
    <Texto>Até seis fotos JPG, PNG ou WebP de 5 MB cada. A primeira aparece na capa do anúncio.</Texto>
    {fotos.map((foto, indice) => <View key={'url' in foto ? foto.url + indice : foto.id} style={{ gap: 7 }}>
      {'url' in foto
        ? <FotoPet foto={foto.url} style={fotoEstilo} />
        : <Image source={{ uri: foto.asset.uri }} style={fotoEstilo} resizeMode="cover" />}
      {indice > 0 && <Botao rotulo={'Usar foto ' + (indice + 1) + ' na capa'} secundario desativado={envio.ocupado || escolhendo}
        acao={() => definirFotos(atuais => [foto, ...atuais.filter((_, posicao) => posicao !== indice)])} />}
      <Botao rotulo={'Remover foto ' + (indice + 1)} secundario desativado={envio.ocupado || escolhendo}
        acao={() => definirFotos(atuais => atuais.filter((_, posicao) => posicao !== indice))} />
    </View>)}
    {fotos.length < maxFotos && <Botao rotulo="Escolher fotos" icone="image-plus" secundario
      acao={() => void selecionarFotos()} desativado={envio.ocupado || escolhendo} />}
    <Aviso texto={erro || envio.erro} />
    <Botao rotulo={envio.ocupado ? 'Salvando…' : anuncio ? 'Salvar alterações' : 'Publicar animal'}
      acao={salvar} desativado={envio.ocupado || escolhendo} />
  </PaginaConta>;
}
