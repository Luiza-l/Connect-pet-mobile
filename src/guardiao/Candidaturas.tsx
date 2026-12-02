import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { andamento, type Candidatura } from '../adocao';
import { Aviso, PaginaConta, useEnvio } from '../auth/telas';
import { useConsulta } from '../consulta';
import { Botao, Texto, Titulo, usarTema } from '../interface';
import type { Chat } from '../mensagens';
import { supabase } from '../services/supabase/cliente';
import { EstadoConsulta, GrupoOpcoes } from '../telas';

type Status = Candidatura['status'];
type Respostas = Record<string, unknown>;
type Recebida = Pick<Candidatura, 'id' | 'pet_name' | 'status' | 'created_at'> & {
  candidate_name: string;
  pet: { name: string } | null;
};
type DossieRecebido = Recebida & { housing: Respostas; routine: Respostas; finance: Respostas; dossier: Record<string, Respostas> };

// Mesmas transições validadas pelo trigger applications_validar_transicao_status.
const transicoes: Record<Status, Status[]> = {
  pending: ['under_review', 'approved', 'rejected'],
  under_review: ['pending', 'approved', 'rejected'],
  approved: ['under_review', 'rejected', 'completed'],
  rejected: ['under_review'],
  completed: ['under_review'],
};
const limiteInicial = 15;
const colunas = 'id,pet_name,status,created_at,candidate_name,pet:pets(name)';

export function CandidaturasRecebidas({ guardiao, revisao, abrir }: {
  guardiao: string; revisao: number; abrir: (item: Recebida) => void;
}) {
  const [limite, definirLimite] = useState(limiteInicial);
  const tema = usarTema();
  const consulta = useConsulta(useCallback(async () => {
    const { data, error } = await supabase.from('applications').select(colunas).eq('guardian_id', guardiao)
      .order('created_at', { ascending: false }).order('id').limit(limite + 1);
    if (error) throw error;
    return data as unknown as Recebida[];
  }, [guardiao, limite, revisao]));

  return <>
    <EstadoConsulta {...consulta} ocupado={consulta.ocupado && !consulta.dados}
      vazio={consulta.dados?.length === 0 ? 'Ainda não há candidaturas para seus animais.' : undefined} />
    {consulta.dados?.slice(0, limite).map(item => <View key={item.id} style={{
      borderWidth: 1, borderColor: tema.borda, borderRadius: 16, padding: 12, gap: 6, backgroundColor: tema.superficie,
    }}>
      <Texto tipo="enfase">{item.pet?.name || item.pet_name || 'Animal da candidatura'}</Texto>
      <Texto>{item.candidate_name} · {new Date(item.created_at).toLocaleDateString('pt-BR')}</Texto>
      <Texto style={{ color: tema.primario }}>{andamento[item.status][0]}</Texto>
      <Botao rotulo="Analisar candidatura" secundario acao={() => abrir(item)} />
    </View>)}
    {(consulta.dados?.length || 0) > limite && <Botao rotulo="Carregar mais candidaturas" secundario acao={() => definirLimite(limite + limiteInicial)} />}
    {!!consulta.dados?.length && <Botao rotulo="Atualizar candidaturas" secundario acao={() => void consulta.atualizar()} />}
  </>;
}

const camposMoradia = {
  housingType: 'Tipo de moradia', housingStatus: 'Condição do imóvel', landlordPermission: 'Autorização do proprietário',
  hasProtection: 'Possui proteção', protectionDetails: 'Detalhes da proteção', accessArea: 'Área de circulação',
};
const camposRotina = {
  adultsCount: 'Adultos', childrenCount: 'Crianças', hoursAlone: 'Horas sem companhia', familyAgreement: 'Concordância familiar',
  allergyCases: 'Há alergias', allergyDetails: 'Cuidados com alergias', dailyCarePlan: 'Cuidados diários',
  travelCarePlan: 'Cuidados em viagens', hasCurrentPets: 'Já possui outros animais',
  currentPetsDescription: 'Animais residentes', previousPetsHistory: 'Experiência anterior',
};
const camposCustos = { costAwareness: 'Ciência dos custos' };
const valores: Record<string, string> = {
  casa: 'Casa', apartamento: 'Apartamento', sobrado: 'Sobrado', sitio: 'Sítio',
  proprio: 'Próprio', alugado: 'Alugado', livre_total: 'Toda a casa', area_especifica: 'Área específica',
};

function RespostasDoDossie({ titulo, campos, respostas }: { titulo: string; campos: Record<string, string>; respostas: Respostas }) {
  const linhas = Object.entries(campos).flatMap(([chave, pergunta]) => {
    const valor = respostas[chave];
    if (typeof valor === 'boolean') return [[pergunta, valor ? 'Sim' : 'Não']];
    if (typeof valor === 'number' || (typeof valor === 'string' && valor.trim())) return [[pergunta, valores[String(valor)] || String(valor)]];
    return [];
  });
  if (!linhas.length) return null;
  return <View style={{ gap: 7 }}>
    <Titulo>{titulo}</Titulo>
    {linhas.map(([pergunta, resposta]) => <View key={pergunta}><Texto tipo="enfase">{pergunta}</Texto><Texto>{resposta}</Texto></View>)}
  </View>;
}

export function RevisarCandidatura({ id, guardiao, fechar, conversar, informarEnvio }: {
  id: string; guardiao: string; fechar: () => void; conversar: (chat: Chat) => void; informarEnvio: (ocupado: boolean) => void;
}) {
  const [novo, definirNovo] = useState<Status>();
  const [aviso, definirAviso] = useState('');
  const envio = useEnvio();
  useEffect(() => {
    informarEnvio(envio.ocupado);
    return () => informarEnvio(false);
  }, [envio.ocupado, informarEnvio]);
  const consulta = useConsulta(useCallback(async () => {
    const { data, error } = await supabase.from('applications').select(colunas + ',housing,routine,finance,dossier')
      .eq('guardian_id', guardiao).eq('id', id).single();
    if (error) throw error;
    return data as unknown as DossieRecebido;
  }, [guardiao, id]));
  const registro = consulta.dados;

  function salvar() {
    if (!registro || !novo || !transicoes[registro.status].includes(novo)) return;
    definirAviso('');
    void envio.executar(async () => {
      const { data, error } = await supabase.from('applications').update({ status: novo })
        .eq('id', registro.id).eq('guardian_id', guardiao).eq('status', registro.status).select('id').maybeSingle();
      if (error) throw error;
      definirNovo(undefined);
      definirAviso(data ? 'Status atualizado.' : 'A candidatura foi atualizada em outro dispositivo.');
      await consulta.atualizar();
    });
  }

  return <PaginaConta titulo="Analisar candidatura" descricao={registro ? registro.pet?.name || registro.pet_name || undefined : undefined}>
    <Botao rotulo="Voltar às candidaturas" secundario icone="arrow-left" desativado={envio.ocupado} acao={fechar} />
    <EstadoConsulta {...consulta} ocupado={consulta.ocupado && !registro} />
    {registro && <>
      <Texto tipo="enfase">{registro.candidate_name}</Texto>
      <Texto>Status atual · {andamento[registro.status][0]}</Texto>
      <GrupoOpcoes titulo="Mudar status" valor={novo || registro.status}
        opcoes={transicoes[registro.status].map(valor => [valor, andamento[valor][0]])} escolher={definirNovo} />
      <Botao rotulo={envio.ocupado ? 'Atualizando…' : 'Salvar status'} acao={salvar} desativado={!novo || envio.ocupado} />
      <Aviso texto={envio.erro || aviso} />
      <Botao rotulo="Conversar sobre a candidatura" secundario desativado={envio.ocupado} acao={() => conversar({
        id, tipo: 'candidatura', titulo: registro.pet?.name || registro.pet_name || 'Candidatura', responsavel: registro.candidate_name,
      })} />
      <RespostasDoDossie titulo="Moradia" campos={camposMoradia} respostas={{ ...registro.dossier?.moradia, ...registro.housing }} />
      <RespostasDoDossie titulo="Rotina e família" campos={camposRotina} respostas={{ ...registro.dossier?.rotina, ...registro.routine }} />
      <RespostasDoDossie titulo="Custos" campos={camposCustos} respostas={{ ...registro.dossier?.financas, ...registro.finance }} />
    </>}
  </PaginaConta>;
}
