import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Aviso, useEnvio } from './auth/telas';
import { energias, especies, filtrosIniciais, idades, listarPets, portes, type Pet } from './catalogo';
import { calcularCompatibilidadeDeterministica, type QuestionarioCompatibilidade } from './compatibilidade';
import type { PerfilAdotante } from './conta';
import { Botao, Texto, Titulo, usarTema } from './interface';
import { supabase } from './services/supabase/cliente';
import { GrupoOpcoes, opcoes } from './telas';

function questionarioInicial(perfil?: PerfilAdotante): QuestionarioCompatibilidade {
  return {
    preferredSpecies: perfil?.species_preference === 'dog' || perfil?.species_preference === 'cat' ? perfil.species_preference : 'all',
    preferredSize: perfil?.size_preference && perfil.size_preference !== 'any' ? perfil.size_preference : 'all',
    preferredAge: 'all', preferredEnergy: 'all', hasChildren: perfil?.has_children ?? false,
    residentPets: 'none', acceptsSpecialNeeds: false,
  };
}
function avaliar(pet: Pet, quiz: QuestionarioCompatibilidade) {
  return {
    pet,
    ...calcularCompatibilidadeDeterministica(quiz, {
      id: pet.id, name: pet.name, species: pet.species, size: pet.size, ageCategory: pet.age_category,
      energyLevel: pet.energy_level, compatibleWithChildren: pet.compatible_with_children, compatibleWithDogs: pet.compatible_with_dogs,
      compatibleWithCats: pet.compatible_with_cats, temperament: pet.temperament || [], specialNeeds: pet.special_needs || undefined,
    }),
  };
}
type Resultado = ReturnType<typeof avaliar>;
type Recomendacao = { petId: string; resumo: string; motivos: string[]; cuidados: string[] };
const classificacoes = { high: 'Alta', medium: 'Média', moderate: 'Moderada' };

export function TelaMatch({ perfil, fechar, card }: {
  perfil?: PerfilAdotante; fechar: () => void; card: (pet: Pet) => ReactNode;
}) {
  const tema = usarTema();
  const [quiz, editar] = useState(() => questionarioInicial(perfil));
  const [calculo, definirCalculo] = useState<{ quiz: QuestionarioCompatibilidade; resultados: Resultado[] }>();
  const resultados = calculo?.resultados;
  const [ia, definirIA] = useState<Recomendacao[]>();
  const envio = useEnvio();
  const enriquecimento = useEnvio();
  const [mostrar, definirMostrar] = useState(8);

  function definir<K extends keyof QuestionarioCompatibilidade>(chave: K, valor: QuestionarioCompatibilidade[K]) {
    editar(atual => ({ ...atual, [chave]: valor }));
  }
  function buscar() {
    void envio.executar(async () => {
      const limite = 100;
      const avaliados = new Map<string, Resultado>();
      for (let inicio = 0; ; inicio += limite) {
        const pets = await listarPets(filtrosIniciais, inicio, limite, true);
        for (const pet of pets) avaliados.set(pet.id, avaliar(pet, quiz));
        if (pets.length < limite) break;
      }
      definirCalculo({ quiz, resultados: [...avaliados.values()].sort((a, b) => b.score - a.score) });
      definirMostrar(8);
      definirIA(undefined);
    });
  }
  function contextualizar() {
    if (!calculo) return;
    void enriquecimento.executar(async () => {
      const { data, error } = await supabase.functions.invoke('analisar-compatibilidade', {
        body: { tipo: 'smart_match', questionario: calculo.quiz, petIds: calculo.resultados.slice(0, 3).map(item => item.pet.id) },
      });
      if (error || !Array.isArray(data?.recomendacoes)) throw error || new Error();
      definirIA(data.recomendacoes as Recomendacao[]);
    });
  }
  return <>
    <Titulo>Smart Match</Titulo>
    <Botao rotulo="Voltar" secundario icone="arrow-left" acao={fechar} />
    {!resultados && <>
      <GrupoOpcoes titulo="Espécie" valor={quiz.preferredSpecies} escolher={valor => definir('preferredSpecies', valor)} opcoes={ [['all', 'Qualquer'], ...opcoes(especies)] } />
      <GrupoOpcoes titulo="Porte" valor={quiz.preferredSize} escolher={valor => definir('preferredSize', valor)} opcoes={ [['all', 'Qualquer'], ...opcoes(portes)] } />
      <GrupoOpcoes titulo="Faixa etária" valor={quiz.preferredAge} escolher={valor => definir('preferredAge', valor)} opcoes={ [['all', 'Qualquer'], ...opcoes(idades)] } />
      <GrupoOpcoes titulo="Nível de energia" valor={quiz.preferredEnergy} escolher={valor => definir('preferredEnergy', valor)} opcoes={ [['all', 'Qualquer'], ...opcoes(energias)] } />
      <GrupoOpcoes titulo="Há crianças em casa?" valor={String(quiz.hasChildren)} escolher={valor => definir('hasChildren', valor === 'true')} opcoes={ [['true', 'Sim'], ['false', 'Não']] } />
      <GrupoOpcoes titulo="Animais que já vivem em casa" valor={quiz.residentPets} escolher={valor => definir('residentPets', valor)}
        opcoes={ [['none', 'Nenhum'], ['dog', 'Cães'], ['cat', 'Gatos'], ['both', 'Cães e gatos']] } />
      <GrupoOpcoes titulo="Pode cuidar de um pet com necessidades especiais?" valor={String(quiz.acceptsSpecialNeeds)}
        escolher={valor => definir('acceptsSpecialNeeds', valor === 'true')} opcoes={ [['true', 'Sim'], ['false', 'Não']] } />
      <Aviso texto={envio.erro} />
      <Botao rotulo={envio.ocupado ? 'Calculando…' : 'Ver recomendações'} acao={buscar} desativado={envio.ocupado} />
    </>}
    {resultados && <>
      <Titulo>Recomendações</Titulo>
      <Botao rotulo="Editar respostas" secundario desativado={enriquecimento.ocupado} acao={() => definirCalculo(undefined)} />
      {!resultados.length && <Texto>Nenhum pet disponível para recomendar no momento.</Texto>}
      {!!resultados.length && <Botao rotulo={enriquecimento.ocupado ? 'Consultando…' : 'Contextualizar as primeiras sugestões com IA'}
        acao={contextualizar} desativado={enriquecimento.ocupado} secundario />}
      <Aviso texto={enriquecimento.erro ? 'A IA está indisponível. Você ainda pode consultar o índice e os fatores de cada sugestão.' : ''} />
      {resultados.slice(0, mostrar).map(item => {
        const contexto = ia?.find(recomendacao => recomendacao.petId === item.pet.id);
        return <View key={item.pet.id} style={{ gap: 7 }}>
          <Texto tipo="enfase" style={{ color: tema.primario }}>{item.score}/100 · Compatibilidade {classificacoes[item.compatibilityLevel].toLowerCase()}</Texto>
          {card(item.pet)}
          {item.matchedReasons.map(motivo => <Texto key={motivo}>{motivo}</Texto>)}
          {item.adaptationTips.map(cuidado => <Texto key={cuidado} style={{ color: tema.secundario }}>{cuidado}</Texto>)}
          {!!contexto?.resumo && <Texto><Texto tipo="enfase">Contexto da IA. </Texto>{contexto.resumo}</Texto>}
          {contexto?.motivos?.map(motivo => <Texto key={motivo}>{motivo}</Texto>)}
          {contexto?.cuidados?.map(cuidado => <Texto key={cuidado}>{cuidado}</Texto>)}
        </View>;
      })}
      {resultados.length > mostrar && <Botao rotulo="Ver mais recomendações" secundario acao={() => definirMostrar(mostrar + 8)} />}
    </>}
  </>;
}
