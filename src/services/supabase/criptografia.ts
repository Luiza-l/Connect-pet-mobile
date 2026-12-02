import { CryptoDigestAlgorithm, digest, getRandomValues } from 'expo-crypto';
import { Platform } from 'react-native';

// O cliente Auth usa a interface Web Crypto para gerar o verificador e o
// desafio S256. No Hermes, preenche apenas os métodos ausentes usados no PKCE.
export function prepararPKCE() {
  if (Platform.OS === 'web') return;
  if (!globalThis.crypto) Object.defineProperty(globalThis, 'crypto', { configurable: true, value: {} });
  if (!globalThis.crypto.getRandomValues) {
    Object.defineProperty(globalThis.crypto, 'getRandomValues', { configurable: true, value: getRandomValues });
  }
  if (!globalThis.crypto.subtle) {
    Object.defineProperty(globalThis.crypto, 'subtle', {
      configurable: true,
      value: {
        digest(algoritmo: string, bytes: BufferSource) {
          if (algoritmo !== 'SHA-256') throw new Error('Algoritmo de resumo indisponível.');
          return digest(CryptoDigestAlgorithm.SHA256, bytes);
        },
      },
    });
  }
}
