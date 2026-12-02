// F?rmula determin?stica da vers?o web do ConnectPet.
export interface PetParaAvaliacao {
  id: string;
  name?: string;
  species: "dog" | "cat";
  size: "small" | "medium" | "large";
  ageCategory: "puppy" | "young" | "adult" | "senior";
  energyLevel: "calm" | "moderate" | "high";
  compatibleWithChildren: "yes" | "no" | "unknown";
  compatibleWithDogs: "yes" | "no" | "unknown";
  compatibleWithCats: "yes" | "no" | "unknown";
  temperament: string[];
  specialNeeds?: string;
}

export interface QuestionarioCompatibilidade {
  preferredSpecies: "all" | "dog" | "cat";
  preferredSize: "all" | "small" | "medium" | "large";
  preferredAge: "all" | "puppy" | "young" | "adult" | "senior";
  preferredEnergy: "all" | "calm" | "moderate" | "high";
  hasChildren: boolean;
  residentPets: "none" | "dog" | "cat" | "both";
  acceptsSpecialNeeds: boolean;
}

export interface ResultadoCompatibilidadeLocal {
  score: number;
  compatibilityLevel: "high" | "medium" | "moderate";
  matchedReasons: string[];
  adaptationTips: string[];
  origemAnalise: "local";
}

function limitar(numero: number, minimo: number, maximo: number) {
  return Math.min(maximo, Math.max(minimo, Math.round(numero)));
}

export function calcularCompatibilidadeDeterministica(
  questionario: QuestionarioCompatibilidade,
  pet: PetParaAvaliacao,
): ResultadoCompatibilidadeLocal {
  let pontuacao = 60;
  const motivos: string[] = [];
  const cuidados: string[] = [];

  if (questionario.preferredSpecies === "all" || questionario.preferredSpecies === pet.species) {
    pontuacao += questionario.preferredSpecies === "all" ? 0 : 12;
    motivos.push(questionario.preferredSpecies === "all" ? "Você está aberto à espécie deste pet." : "A espécie corresponde à sua preferência.");
  } else {
    pontuacao -= 35;
  }

  if (questionario.preferredSize === "all" || questionario.preferredSize === pet.size) {
    pontuacao += questionario.preferredSize === "all" ? 0 : 8;
    if (questionario.preferredSize !== "all") motivos.push("O porte corresponde ao que você procura.");
  } else {
    pontuacao -= 10;
  }

  if (questionario.preferredAge === "all" || questionario.preferredAge === pet.ageCategory) {
    if (questionario.preferredAge !== "all") {
      pontuacao += 8;
      motivos.push("A faixa etária corresponde à sua preferência.");
    }
  } else {
    pontuacao -= 8;
  }

  if (questionario.preferredEnergy === "all" || questionario.preferredEnergy === pet.energyLevel) {
    if (questionario.preferredEnergy !== "all") {
      pontuacao += 10;
      motivos.push("O nível de energia informado corresponde ao perfil que você procura.");
    }
  } else {
    pontuacao -= 12;
    cuidados.push("O nível de energia informado no anúncio difere da sua preferência.");
  }

  if (questionario.hasChildren) {
    if (pet.compatibleWithChildren === "yes") {
      pontuacao += 10;
      motivos.push("O responsável informou boa convivência observada com crianças.");
    } else if (pet.compatibleWithChildren === "no") {
      pontuacao -= 30;
      cuidados.push("O anúncio informa que a convivência com crianças não é recomendada.");
    } else cuidados.push("A convivência com crianças ainda não foi avaliada pelo responsável.");
  }

  const avaliarConvivencia = (tipo: "cão" | "gato", compatibilidade: PetParaAvaliacao["compatibleWithDogs"]) => {
    if (compatibilidade === "yes") {
      pontuacao += 8;
      motivos.push(`O responsável informou boa convivência observada com ${tipo === "cão" ? "cães" : "gatos"}.`);
    } else if (compatibilidade === "no") {
      pontuacao -= 25;
      cuidados.push(`O anúncio informa que a convivência com ${tipo === "cão" ? "cães" : "gatos"} não é recomendada.`);
    } else cuidados.push(`A convivência com ${tipo === "cão" ? "cães" : "gatos"} ainda não foi avaliada.`);
  };
  if (questionario.residentPets === "dog" || questionario.residentPets === "both") avaliarConvivencia("cão", pet.compatibleWithDogs);
  if (questionario.residentPets === "cat" || questionario.residentPets === "both") avaliarConvivencia("gato", pet.compatibleWithCats);

  if (pet.specialNeeds) {
    if (questionario.acceptsSpecialNeeds) {
      pontuacao += 5;
      motivos.push("Você está aberto às necessidades especiais informadas neste anúncio.");
      cuidados.push("Confirme com o responsável os cuidados ligados às necessidades específicas deste pet.");
    } else {
      pontuacao -= 25;
      cuidados.push("Este pet possui necessidades especiais e você indicou não ter disponibilidade neste momento.");
    }
  }

  const score = limitar(pontuacao, 20, 99);
  if (motivos.length === 0) motivos.push("O perfil será melhor validado em conversa com o responsável pelo animal.");
  if (cuidados.length === 0) cuidados.push("Planeje uma adaptação gradual e mantenha acompanhamento veterinário preventivo.");

  return {
    score,
    compatibilityLevel: score >= 80 ? "high" : score >= 65 ? "medium" : "moderate",
    matchedReasons: [...new Set(motivos)].slice(0, 4),
    adaptationTips: [...new Set(cuidados)].slice(0, 3),
    origemAnalise: "local",
  };
}
