import { createContext, useCallback, useContext, useEffect, useMemo, useState, type PropsWithChildren, type ReactNode } from 'react';

import { provedorIdentidadeUsuario, type ProvedorIdentidadeUsuario } from '@/services/identidade';
import type { IdentidadeUsuario } from '@/types/identidade/identidade-usuario';

export type EstadoIdentidadeUsuario = 'carregando' | 'interacao_necessaria' | 'pronta' | 'falha_local';
type ContextoIdentidadeUsuario = Readonly<{
  estado: EstadoIdentidadeUsuario;
  identidade: IdentidadeUsuario | null;
  interacao: ReactNode;
  tentarNovamente(): Promise<void>;
}>;

const Contexto = createContext<ContextoIdentidadeUsuario | null>(null);

export function IdentidadeUsuarioProvider({ children, provedor = provedorIdentidadeUsuario }: PropsWithChildren<{ provedor?: ProvedorIdentidadeUsuario }>) {
  const [estado, setEstado] = useState<EstadoIdentidadeUsuario>('carregando');
  const [identidade, setIdentidade] = useState<IdentidadeUsuario | null>(null);
  const carregar = useCallback(async () => {
    setEstado('carregando');
    try {
      const resultado = await provedor.obterEstado();
      if (resultado.tipo === 'pronta') {
        setIdentidade(resultado.identidade);
        setEstado('pronta');
      } else {
        setIdentidade(null);
        setEstado('interacao_necessaria');
      }
    } catch {
      setIdentidade(null);
      setEstado('falha_local');
    }
  }, [provedor]);
  useEffect(() => { void carregar(); }, [carregar]);
  const interacao = useMemo(() => provedor.renderizarInteracao({
    aoConcluir: (novaIdentidade) => {
      setIdentidade(novaIdentidade);
      setEstado('pronta');
    },
    aoFalhar: () => setEstado('interacao_necessaria'),
  }), [provedor]);
  const valor = useMemo(() => ({ estado, identidade, interacao, tentarNovamente: carregar }), [carregar, estado, identidade, interacao]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useIdentidadeUsuario() {
  const contexto = useContext(Contexto);
  if (!contexto) throw new Error('useIdentidadeUsuario deve ser usado dentro de IdentidadeUsuarioProvider.');
  return contexto;
}
