import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

export type Aparencia = 'sistema' | 'claro' | 'escuro';
type Preferencias = { aparencia: Aparencia; economizarDados: boolean };
const padrao: Preferencias = { aparencia: 'sistema', economizarDados: false };
const chave = 'connectpet.preferencias.aparelho.v1';
const Contexto = createContext<{
  dados: Preferencias; carregado: boolean; erro: string; alterar: (mudanca: Partial<Preferencias>) => void;
}>({ dados: padrao, carregado: false, erro: '', alterar: () => {} });
export const usarPreferencias = () => useContext(Contexto);

export function PreferenciasAparelho({ children }: { children: ReactNode }) {
  const [dados, definir] = useState(padrao);
  const [carregado, concluir] = useState(false);
  const [erro, informar] = useState('');
  const atual = useRef(padrao);
  const gravacao = useRef(Promise.resolve());
  useEffect(() => {
    let ativo = true;
    async function carregar() {
      try {
        const salvo = await AsyncStorage.getItem(chave);
        if (!ativo || !salvo) return;
        const valor = JSON.parse(salvo);
        atual.current = {
          aparencia: valor?.aparencia === 'claro' || valor?.aparencia === 'escuro' ? valor.aparencia : 'sistema',
          economizarDados: valor?.economizarDados === true,
        };
        definir(atual.current);
      } catch {
        if (ativo) informar('Não foi possível ler as preferências deste aparelho.');
      } finally {
        if (ativo) concluir(true);
      }
    }
    void carregar();
    return () => { ativo = false; };
  }, []);

  function alterar(mudanca: Partial<Preferencias>) {
    if (!carregado) return;
    const proximo = { ...atual.current, ...mudanca };
    atual.current = proximo;
    definir(proximo);
    informar('');
    gravacao.current = gravacao.current.then(() => AsyncStorage.setItem(chave, JSON.stringify(proximo))).catch(() => {
      if (atual.current === proximo) informar('A mudança vale nesta sessão. Não foi possível salvá-la no aparelho.');
    });
  }
  return <Contexto.Provider value={{ dados, carregado, erro, alterar }}>{children}</Contexto.Provider>;
}
