import { useCallback, useEffect, useRef, useState } from 'react';

export function useConsulta<T>(buscar: () => Promise<T>) {
  const [dados, definirDados] = useState<T>();
  const [erro, definirErro] = useState(false);
  const [ocupado, definirOcupado] = useState(true);
  const versao = useRef(0);

  const atualizar = useCallback(async () => {
    const atual = ++versao.current;
    definirOcupado(true);
    definirErro(false);
    try {
      const resposta = await buscar();
      if (atual === versao.current) definirDados(resposta);
    } catch {
      if (atual === versao.current) definirErro(true);
    } finally {
      if (atual === versao.current) definirOcupado(false);
    }
  }, [buscar]);

  useEffect(() => {
    definirDados(undefined);
    void atualizar();
    return () => { versao.current++; };
  }, [atualizar]);

  return { dados, erro, ocupado, atualizar };
}
