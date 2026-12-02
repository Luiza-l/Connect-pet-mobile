import { randomUUID } from 'expo-crypto';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Aviso, Campo, PaginaConta, useEnvio } from './auth/telas';
import { isValidBirthDate, isValidPhone, validateFullName } from './auth/regrasCadastro';
import { obterPet, type Pet } from './catalogo';
import { obterPerfil, type PerfilAdotante } from './conta';
import { useConsulta } from './consulta';
import { Botao, FotoPet, Texto, Titulo, usarTema } from './interface';
import { supabase } from './services/supabase/cliente';
import { EstadoConsulta, GrupoOpcoes } from './telas';

export const andamento = {
  pending: ['Pendente', 'Aguarde a avaliação do responsável.'],
  under_review: ['Em avaliação', 'Use as mensagens para acompanhar o contato do responsável.'],
  approved: ['Aprovada', 'Combine os próximos passos com o responsável pelas mensagens.'],
  rejected: ['Não aprovada', 'Consulte as mensagens se houver orientação do responsável.'],
  completed: ['Adoção concluída', 'O responsável concluiu esta solicitação.'],
};
export type Candidatura = {
  id: string; pet_id: string | null; pet_name: string | null; pet_photo: string | null;
  guardian_name: string | null; status: keyof typeof andamento; created_at: string;
  pets: { name: string; photos: string[]; guardian_name: string } | null;
};

async function listarCandidaturas() {
  const lista: Candidatura[] = [];
  const limite = 100;
  for (let inicio = 0; ; inicio += limite) {
    const { data, error } = await supabase.from('applications')
      .select('id,pet_id,pet_name,pet_photo,guardian_name,status,created_at,pets(name,photos,guardian_name)')
      .order('created_at', { ascending: false }).order('id').range(inicio, inicio + limite - 1);
    if (error) throw error;
    lista.push(...data as unknown as Candidatura[]);
    if (data.length < limite) return [...new Map(lista.map(item => [item.id, item])).values()];
  }
}

export function MinhasAdocoes({ versao, abrirChat }: { versao: number; abrirChat: (item: Candidatura) => void }) {
  const lista = useConsulta(useCallback(() => listarCandidaturas(), [versao]));
  const tema = usarTema();
  return <>
    <Titulo>Minhas adoções</Titulo>
    <EstadoConsulta {...lista} vazio={lista.dados?.length === 0 ? 'Você ainda não enviou candidaturas.' : undefined} />
    {lista.dados?.map(item => <View key={item.id} style={{ borderRadius: 18, borderWidth: 1, borderColor: tema.borda,
      backgroundColor: tema.superficie, padding: 13, gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <FotoPet emLista foto={item.pets?.photos?.[0] || item.pet_photo} style={{ width: 72, height: 68, borderRadius: 12 }} />
        <View style={{ flex: 1, gap: 4 }}>
          <Texto tipo="enfase">{item.pets?.name || item.pet_name || 'Animal da candidatura'}</Texto>
          <Texto>{item.guardian_name || item.pets?.guardian_name}</Texto>
          <Texto>{new Date(item.created_at).toLocaleDateString('pt-BR')}</Texto>
        </View>
      </View>
      <Texto tipo="enfase" style={{ color: tema.primario }}>{andamento[item.status]?.[0] || item.status}</Texto>
      <Texto>{andamento[item.status]?.[1]}</Texto>
      <Botao rotulo="Mensagens da candidatura" secundario acao={() => abrirChat(item)} />
    </View>)}
    {!!lista.dados?.length && <Botao rotulo="Atualizar candidaturas" secundario acao={() => void lista.atualizar()} />}
  </>;
}

const inicial = {
  housingType: '', housingStatus: '', landlordPermission: false, hasProtection: false, protectionDetails: '', accessArea: '',
  adultsCount: '1', childrenCount: '0', familyAgreement: false, allergyCases: false, allergyDetails: '',
  hoursAlone: '', dailyCarePlan: '', travelCarePlan: '', hasCurrentPets: false, currentPetsDescription: '',
  previousPetsHistory: '', costAwareness: false,
};
type Dossie = typeof inicial;

function validarEtapa(etapa: number, dossie: Dossie, perfil: PerfilAdotante) {
  if (etapa === 0) {
    if (!perfil.birth_date || !isValidBirthDate(perfil.birth_date, 21).valid) return 'É preciso ter 21 anos completos e uma data de nascimento cadastrada.';
    if (!isValidPhone(perfil.primary_phone || '') || !validateFullName(perfil.name).valid) return 'Revise seu nome e telefone na aba Perfil antes de continuar.';
  }
  if (etapa === 1) {
    if (!dossie.housingType || !dossie.housingStatus || !dossie.accessArea) return 'Preencha o tipo e a condição da moradia e a área de circulação.';
    if (dossie.housingStatus === 'alugado' && !dossie.landlordPermission) return 'Informe se há autorização para manter o animal no imóvel alugado.';
    if (dossie.housingType === 'apartamento' && !dossie.hasProtection) return 'A adoção em apartamento exige proteção nas janelas e sacadas.';
  }
  if (etapa === 2) {
    const intervalo = (texto: string, minimo: number, maximo: number) => /^\d+$/.test(texto) && Number(texto) >= minimo && Number(texto) <= maximo;
    if (!intervalo(dossie.adultsCount, 1, 20) || !intervalo(dossie.childrenCount, 0, 15) || !intervalo(dossie.hoursAlone, 0, 14)) return 'Informe de 1 a 20 adultos, de 0 a 15 crianças e de 0 a 14 horas sem companhia.';
    if (!dossie.familyAgreement) return 'Confirme que todos em casa concordam com a adoção.';
    if (dossie.allergyCases && dossie.allergyDetails.trim().length < 10) return 'Descreva como a família lidará com as alergias.';
    if (dossie.dailyCarePlan.trim().length < 20) return 'Descreva o plano de cuidados diários em pelo menos 20 caracteres.';
  }
  if (etapa === 3) {
    if (dossie.hasCurrentPets && dossie.currentPetsDescription.trim().length < 10) return 'Descreva os animais que já vivem na casa.';
    if (!dossie.costAwareness) return 'Confirme que está ciente dos custos da adoção.';
  }
  return '';
}

async function enviarCandidatura(id: string, perfil: PerfilAdotante, pet: Pet, respostas: Dossie) {
  const { data: existentes, error: erroConsulta } = await supabase.from('applications').select('id')
    .eq('pet_id', pet.id).neq('status', 'rejected').limit(1);
  if (erroConsulta) throw erroConsulta;
  if (existentes?.[0]?.id === id) return enviarMensagemInicial(id, perfil, pet);
  if (existentes?.[0]) return { jaEnviada: true, mensagemPendente: false };
  const animal = await obterPet(pet.id);
  if (animal.status === 'adopted') throw new Error('adotado');

  const { housingType, housingStatus, landlordPermission, hasProtection, protectionDetails, accessArea,
    adultsCount, childrenCount, familyAgreement, allergyCases, allergyDetails, hoursAlone, dailyCarePlan,
    travelCarePlan, hasCurrentPets, currentPetsDescription, previousPetsHistory, costAwareness } = respostas;
  const candidate = {
    id: perfil.id, name: perfil.name, email: perfil.email, birthDate: perfil.birth_date,
    primaryPhone: perfil.primary_phone, profession: perfil.profession || '', cpf: perfil.cpf || '',
    rg: perfil.rg || '', socialMedia: perfil.social_media || '',
  };
  const housing = { housingType, housingStatus, landlordPermission: housingStatus === 'alugado' && landlordPermission,
    hasProtection, protectionDetails: hasProtection ? protectionDetails.trim() : '', accessArea };
  const routine = {
    adultsCount: Number(adultsCount), childrenCount: Number(childrenCount), hoursAlone: Number(hoursAlone),
    familyAgreement, allergyCases, allergyDetails: allergyCases ? allergyDetails.trim() : '',
    dailyCarePlan: dailyCarePlan.trim(), travelCarePlan: travelCarePlan.trim(), hasCurrentPets,
    currentPetsDescription: hasCurrentPets ? currentPetsDescription.trim() : '', previousPetsHistory: previousPetsHistory.trim(),
  };
  const finance = { costAwareness };
  const { error } = await supabase.from('applications').insert({
    id, pet_id: animal.id, guardian_id: animal.guardian_id, status: 'pending',
    candidate_id: perfil.id, candidate_name: candidate.name, candidate_email: candidate.email, candidate_phone: candidate.primaryPhone,
    candidate, housing, routine, finance, dossier: { versao: 2, moradia: housing, rotina: routine, financas: finance },
  });
  if (error) {
    const confirmada = await supabase.from('applications').select('id').eq('id', id).maybeSingle();
    if (!confirmada.data) throw error;
  }

  return enviarMensagemInicial(id, perfil, pet);
}

async function enviarMensagemInicial(id: string, perfil: PerfilAdotante, pet: Pet) {
  const { error } = await supabase.from('application_messages').insert({
    id, application_id: id, sender_id: perfil.id, sender_name: perfil.name, sender_role: 'candidate',
    message: 'Olá! Acabei de enviar minha candidatura para adotar ' + pet.name + '.',
  });
  return { jaEnviada: false, mensagemPendente: !!error && error.code !== '23505' };
}

const titulos = ['Dados do adotante', 'Segurança da moradia', 'Rotina e família', 'Animais e custos'];
export function FormularioAdocao({ id, pet, fechar, finalizar, informarEnvio }: {
  id: string; pet: Pet; fechar: () => void; finalizar: (aviso: string) => void; informarEnvio: (ocupado: boolean) => void;
}) {
  const perfil = useConsulta(useCallback(() => obterPerfil(id), [id]));
  const [etapa, definirEtapa] = useState(0);
  const [dossie, editar] = useState(inicial);
  const [erro, definirErro] = useState('');
  const envio = useEnvio();
  const protocolo = useRef<string | null>(null);
  useEffect(() => {
    informarEnvio(envio.ocupado);
    return () => informarEnvio(false);
  }, [envio.ocupado, informarEnvio]);
  const definir = <K extends keyof Dossie>(chave: K, valor: Dossie[K]) => {
    definirErro('');
    editar(atual => ({ ...atual, [chave]: valor }));
  };
  const campo = (chave: keyof Dossie, rotulo: string, numero = false) => <Campo rotulo={rotulo} value={String(dossie[chave])}
    onChangeText={texto => definir(chave, numero ? texto.replace(/\D/g, '').slice(0, 2) : texto)}
    keyboardType={numero ? 'number-pad' : 'default'} multiline={!numero} maxLength={numero ? 2 : 500} />;
  const simNao = (chave: keyof Dossie, titulo: string) => <GrupoOpcoes titulo={titulo}
    valor={String(dossie[chave])} opcoes={ [['true', 'Sim'], ['false', 'Não']] }
    escolher={valor => definir(chave, valor === 'true')} />;
  function proximo() {
    if (!perfil.dados) return;
    const candidato = perfil.dados;
    const erroEtapa = validarEtapa(etapa, dossie, candidato);
    definirErro(erroEtapa);
    if (erroEtapa) return;
    if (etapa < 3) { definirEtapa(valor => valor + 1); return; }
    void envio.executar(async () => {
      protocolo.current ??= randomUUID();
      try {
        const resultado = await enviarCandidatura(protocolo.current, candidato, pet, dossie);
        let aviso = 'Candidatura enviada.';
        if (resultado.jaEnviada) aviso = 'Você já tem uma candidatura para este animal.';
        else if (resultado.mensagemPendente) aviso = 'Candidatura enviada. Use as mensagens para entrar em contato com o responsável.';
        finalizar(aviso);
      } catch (e) {
        if (e instanceof Error && e.message === 'adotado') { definirErro('Este animal já foi adotado.'); return; }
        throw e;
      }
    });
  }

  return <PaginaConta titulo="Candidatura de adoção" descricao={pet.name + ' · ' + pet.guardian_name}>
      <Botao rotulo="Fechar formulário" secundario acao={fechar} desativado={envio.ocupado} />
      {!perfil.dados && <EstadoConsulta {...perfil} />}
      {perfil.dados && <>
        <Texto tipo="enfase">Etapa {etapa + 1} de {titulos.length}</Texto>
        <Titulo>{titulos[etapa]}</Titulo>
        {etapa === 0 && <>
          <Texto>O responsável pelo animal receberá seus dados do perfil e as respostas deste dossiê.</Texto>
          <Texto tipo="enfase">{perfil.dados.name}</Texto>
          <Texto>{perfil.dados.email}</Texto>
          {!!perfil.dados.primary_phone && <Texto>{perfil.dados.primary_phone}</Texto>}
        </>}
        {etapa === 1 && <>
          <GrupoOpcoes titulo="Tipo de moradia" valor={dossie.housingType} escolher={valor => definir('housingType', valor)}
            opcoes={ [['casa', 'Casa'], ['apartamento', 'Apartamento'], ['sobrado', 'Sobrado'], ['sitio', 'Sítio']] } />
          <GrupoOpcoes titulo="Condição do imóvel" valor={dossie.housingStatus} escolher={valor => definir('housingStatus', valor)}
            opcoes={ [['proprio', 'Próprio'], ['alugado', 'Alugado']] } />
          {dossie.housingStatus === 'alugado' && simNao('landlordPermission', 'Há autorização para ter um pet?')}
          {simNao('hasProtection', 'Há telas, muros ou outras proteções?')}
          {dossie.hasProtection && campo('protectionDetails', 'Detalhes da proteção')}
          <GrupoOpcoes titulo="Área de circulação" valor={dossie.accessArea} escolher={valor => definir('accessArea', valor)}
            opcoes={ [['livre_total', 'Toda a casa'], ['area_especifica', 'Área específica']] } />
        </>}
        {etapa === 2 && <>
          {campo('adultsCount', 'Quantos adultos moram na casa?', true)}
          {campo('childrenCount', 'Quantas crianças moram na casa?', true)}
          {campo('hoursAlone', 'Horas por dia em que o pet ficará sozinho', true)}
          {simNao('familyAgreement', 'Todos concordam com a adoção?')}
          {simNao('allergyCases', 'Há alguém com alergia?')}
          {dossie.allergyCases && campo('allergyDetails', 'Como vocês cuidarão das alergias?')}
          {campo('dailyCarePlan', 'Como serão os cuidados diários?')}
          {campo('travelCarePlan', 'Quem cuidará do pet em viagens?')}
        </>}
        {etapa === 3 && <>
          {simNao('hasCurrentPets', 'Já vivem outros animais na casa?')}
          {dossie.hasCurrentPets && campo('currentPetsDescription', 'Descreva os animais e como pretende apresentá-los')}
          {campo('previousPetsHistory', 'Conte sobre sua experiência com outros pets')}
          {simNao('costAwareness', 'Está ciente dos custos de alimentação, saúde e imprevistos?')}
        </>}
        <Aviso texto={erro || envio.erro} />
        <Botao rotulo={envio.ocupado ? 'Enviando…' : etapa === 3 ? 'Enviar candidatura' : 'Continuar'}
          acao={proximo} desativado={envio.ocupado} />
        {etapa > 0 && <Botao rotulo="Etapa anterior" secundario desativado={envio.ocupado}
          acao={() => { definirErro(''); definirEtapa(valor => valor - 1); }} />}
      </>}
  </PaginaConta>;
}
