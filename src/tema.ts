const claro = {
  fundo: '#F4F8FC',
  superficie: '#FFFFFF',
  texto: '#102C45',
  secundario: '#4B6479',
  primario: '#006CAC',
  sobrePrimario: '#FFFFFF',
  suave: '#E1F2FC',
  sobreSuave: '#065884',
  borda: '#D9E5EF',
  trilho: '#E7EFF7',
  favorito: '#AB315D',
  fundoFavorito: '#FCEBF2',
  positivo: '#176342',
  fundoPositivo: '#E4F6EA',
  emProcesso: '#79500D',
  fundoEmProcesso: '#FFF1D2',
  mascara: '#071A30A3',
};

export type Tema = typeof claro;

const escuro: Tema = {
  fundo: '#080E1A',
  superficie: '#111C2C',
  texto: '#EDF6FE',
  secundario: '#ADBED0',
  primario: '#65C9FF',
  sobrePrimario: '#082033',
  suave: '#18374E',
  sobreSuave: '#A3DFFF',
  borda: '#2A3D53',
  trilho: '#25364A',
  favorito: '#FF9CBD',
  fundoFavorito: '#46293D',
  positivo: '#97E4BA',
  fundoPositivo: '#193D32',
  emProcesso: '#F5CF83',
  fundoEmProcesso: '#48391F',
  mascara: '#000000A6',
};

export const temas = { claro, escuro };

export const fontes = {
  titulo: 'PlayfairDisplay_700Bold',
  regular: 'PlusJakartaSans_500Medium',
  enfase: 'PlusJakartaSans_700Bold',
};
