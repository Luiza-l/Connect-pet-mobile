import AsyncStorage from '@react-native-async-storage/async-storage';
import { AESEncryptionKey, AESKeySize, AESSealedData, aesDecryptAsync, aesEncryptAsync } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const nomeChave = 'connectpet.auth.aes.v1';
let criandoChave: Promise<AESEncryptionKey> | undefined;

async function criarOuLerChave() {
  const existente = await SecureStore.getItemAsync(nomeChave);
  if (existente) return AESEncryptionKey.import(existente, 'base64');
  const chave = await AESEncryptionKey.generate(AESKeySize.AES256);
  await SecureStore.setItemAsync(nomeChave, await chave.encoded('base64'), {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  return chave;
}

// A sessão pode exceder o limite do Keychain. Somente a chave fica no SecureStore.
const armazenamentoNativo = {
  async getItem(nome: string) {
    const cifrado = await AsyncStorage.getItem(nome);
    if (!cifrado) return null;
    const material = await SecureStore.getItemAsync(nomeChave);
    if (!material) return null;
    const chave = await AESEncryptionKey.import(material, 'base64');
    const bytes = await aesDecryptAsync(AESSealedData.fromCombined(cifrado), chave);
    return new TextDecoder().decode(bytes);
  },
  async setItem(nome: string, valor: string) {
    criandoChave ??= criarOuLerChave().finally(() => { criandoChave = undefined; });
    const chave = await criandoChave;
    const cifrado = await aesEncryptAsync(new TextEncoder().encode(valor), chave);
    await AsyncStorage.setItem(nome, await cifrado.combined('base64'));
  },
  removeItem: (nome: string) => AsyncStorage.removeItem(nome),
};

export const armazenamento = Platform.OS === 'web' ? AsyncStorage : armazenamentoNativo;
