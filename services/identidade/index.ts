import { createElement } from 'react';

import { ColetaNomePreferido } from '../../components/identidade/ColetaNomePreferido';
import { ProvedorIdentidadeLocalDesenvolvimento } from './provedor-identidade-local-desenvolvimento';

export type { ProvedorIdentidadeUsuario } from './provedor-identidade-usuario';

// Único ponto de composição da identidade temporária. A futura autenticação
// substituirá esta implementação e sua interação sem alterar o portão ou telas.
export const provedorIdentidadeUsuario =
  new ProvedorIdentidadeLocalDesenvolvimento(undefined, {
    renderizarInteracao: ({ criarIdentidade, manipuladores }) =>
      createElement(ColetaNomePreferido, {
        aoConfirmar: async (nomePreferido: string) => {
          try {
            manipuladores.aoConcluir(
              await criarIdentidade(nomePreferido),
            );
          } catch {
            manipuladores.aoFalhar();
            throw new Error('Não foi possível criar a identidade local.');
          }
        },
      }),
  });
