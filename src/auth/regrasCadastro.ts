// Regras em comum com o cadastro web do ConnectPet.
export function formatCPF(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
}

export function formatPhone(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length === 0) return "";
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
}

export function isValidCPF(cpf: string): boolean {
  const clean = cpf.replace(/\D/g, "");
  if (clean.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(clean)) return false;

  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += parseInt(clean.charAt(i), 10) * (10 - i);
  }
  let rev = 11 - (sum % 11);
  if (rev === 10 || rev === 11) rev = 0;
  if (rev !== parseInt(clean.charAt(9), 10)) return false;

  sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += parseInt(clean.charAt(i), 10) * (11 - i);
  }
  rev = 11 - (sum % 11);
  if (rev === 10 || rev === 11) rev = 0;
  return rev === parseInt(clean.charAt(10), 10);
}

export function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 11) return false;
  const ddd = parseInt(digits.slice(0, 2), 10);
  if (ddd < 11 || ddd > 99) return false;
  // Se for celular (11 dígitos), deve iniciar com o dígito 9
  if (digits.length === 11 && digits.charAt(2) !== "9") return false;
  return true;
}

export function isValidEmail(email: string): boolean {
  const clean = email.trim();
  if (clean.length < 5 || clean.length > 100) return false;
  return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(clean);
}

export function isValidBirthDate(dateStr: string, minAge = 18, maxAge = 120): { valid: boolean; error?: string } {
  if (!dateStr) return { valid: false, error: "Data de nascimento é obrigatória." };
  const birth = new Date(dateStr + "T00:00:00");
  if (isNaN(birth.getTime())) return { valid: false, error: "Data de nascimento inválida." };

  const today = new Date();
  if (birth > today) return { valid: false, error: "A data de nascimento não pode estar no futuro." };

  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }

  if (age < minAge) {
    return { valid: false, error: `É necessário ter no mínimo ${minAge} anos para se cadastrar.` };
  }
  if (age > maxAge) {
    return { valid: false, error: "Data de nascimento fora do intervalo válido." };
  }

  return { valid: true };
}

export function validateFullName(name: string, fieldLabel = "Nome completo"): { valid: boolean; error?: string } {
  const trimmed = name.trim();
  if (!trimmed) {
    return { valid: false, error: `${fieldLabel} é obrigatório.` };
  }
  if (trimmed.length < 3) {
    return { valid: false, error: `${fieldLabel} deve conter pelo menos 3 caracteres.` };
  }
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length < 2) {
    return { valid: false, error: `Por favor, informe ${fieldLabel.toLowerCase()} (nome e sobrenome).` };
  }
  if (!parts.every((parte) => /^[\p{L}\p{M}'’-]+$/u.test(parte))) {
    return { valid: false, error: `${fieldLabel} deve conter apenas letras, espaços, hífens e apóstrofos.` };
  }
  return { valid: true };
}

export function validateSocialProfile(value: string): { valid: boolean; error?: string } {
  const texto = value.trim();
  if (!texto) return { valid: true };

  if (/^@[a-zA-Z0-9._-]{2,30}$/.test(texto)) return { valid: true };

  try {
    const endereco = new URL(/^https?:\/\//i.test(texto) ? texto : `https://${texto}`);
    if (!endereco.hostname.includes(".") || endereco.username || endereco.password) {
      throw new Error("Endereço inválido");
    }
    return { valid: true };
  } catch {
    return {
      valid: false,
      error: "Informe um usuário como @perfil ou um link público válido, como instagram.com/perfil.",
    };
  }
}

const PARTICULAS_NOME = new Set([
  "a", "ao", "aos", "com", "da", "das", "de", "do", "dos", "e", "em",
  "na", "nas", "no", "nos", "para", "por", "sem",
]);

const SIGLAS_CONHECIDAS = new Set([
  "CEO", "CFO", "CNPJ", "CPF", "CRM", "CTO", "EPP", "LTDA", "MEI", "OAB",
  "ONG", "OSC", "OSCIP", "PJ", "RH", "S/A", "TI", "UI", "UX",
]);

function temLetra(valor: string): boolean {
  return /\p{L}/u.test(valor);
}

function ehTextoTodoMaiusculo(valor: string): boolean {
  return temLetra(valor)
    && valor === valor.toLocaleUpperCase("pt-BR")
    && valor !== valor.toLocaleLowerCase("pt-BR");
}

function capitalizarParteNome(parte: string, textoTodoMaiusculo: boolean): string {
  if (!temLetra(parte)) return parte;

  const parteMaiuscula = parte.toLocaleUpperCase("pt-BR");
  if (SIGLAS_CONHECIDAS.has(parteMaiuscula)
    || /^(?:[IVXLCDM]+)$/u.test(parte)
    || /^(?:\p{Lu}\.){2,}$/u.test(parte)) {
    return parteMaiuscula;
  }

  const temMinuscula = /\p{Ll}/u.test(parte);
  const temMaiuscula = /\p{Lu}/u.test(parte);
  if (!textoTodoMaiusculo && parte === parteMaiuscula && parte.length >= 2 && parte.length <= 4) {
    return parte;
  }
  if (!textoTodoMaiusculo && temMinuscula && temMaiuscula) {
    return parte;
  }

  const minuscula = parte.toLocaleLowerCase("pt-BR");
  return minuscula.replace(/^\p{L}/u, (letra) => letra.toLocaleUpperCase("pt-BR"));
}

function capitalizarPalavraNome(palavra: string, textoTodoMaiusculo: boolean): string {
  return palavra
    .split(/([-’'])/u)
    .map((parte, indice) => indice % 2 === 0 ? capitalizarParteNome(parte, textoTodoMaiusculo) : parte)
    .join("");
}

/**
 * Padroniza nomes sem destruir siglas conhecidas, algarismos romanos ou grafias em camel case.
 */
export function capitalizarNomeProprio(valor: string): string {
  const texto = valor.trim().replace(/\s+/g, " ");
  if (!texto) return "";

  const textoTodoMaiusculo = ehTextoTodoMaiusculo(texto);
  return texto
    .split(" ")
    .map((palavra, indice) => {
      const palavraMinuscula = palavra.toLocaleLowerCase("pt-BR");
      if (indice > 0 && PARTICULAS_NOME.has(palavraMinuscula)) return palavraMinuscula;
      if (indice > 0 && /^d['’]\p{L}/u.test(palavraMinuscula)) {
        return `d${palavra[1]}${capitalizarPalavraNome(palavra.slice(2), textoTodoMaiusculo)}`;
      }
      return capitalizarPalavraNome(palavra, textoTodoMaiusculo);
    })
    .join(" ");
}

export function formatCNPJ(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 14);
  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  if (digits.length <= 8) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
  if (digits.length <= 12) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
  }
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12, 14)}`;
}

export function isValidCNPJ(cnpj: string): boolean {
  const clean = cnpj.replace(/\D/g, "");
  if (clean.length !== 14) return false;

  // Rejeita sequências de dígitos iguais (ex: 00000000000000, 11111111111111)
  if (/^(\d)\1{13}$/.test(clean)) return false;

  // 1º Dígito Verificador
  const weights1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  let sum1 = 0;
  for (let i = 0; i < 12; i++) {
    sum1 += parseInt(clean.charAt(i), 10) * weights1[i];
  }
  const rem1 = sum1 % 11;
  const digit1 = rem1 < 2 ? 0 : 11 - rem1;
  if (digit1 !== parseInt(clean.charAt(12), 10)) return false;

  // 2º Dígito Verificador
  const weights2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  let sum2 = 0;
  for (let i = 0; i < 13; i++) {
    sum2 += parseInt(clean.charAt(i), 10) * weights2[i];
  }
  const rem2 = sum2 % 11;
  const digit2 = rem2 < 2 ? 0 : 11 - rem2;
  return digit2 === parseInt(clean.charAt(13), 10);
}

export function validateOrganizationName(name: string): { valid: boolean; error?: string } {
  const texto = name.trim();
  if (texto.length < 3 || texto.length > 100) {
    return { valid: false, error: "O nome da organização deve ter entre 3 e 100 caracteres." };
  }
  if (!/[\p{L}]/u.test(texto) || !/^[\p{L}\p{M}\p{N}\s&'’()./-]+$/u.test(texto)) {
    return { valid: false, error: "Informe um nome de organização válido." };
  }
  return { valid: true };
}
