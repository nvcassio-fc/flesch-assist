import * as Speech from 'expo-speech';

import {
  ErroSinteseInterrompida,
  ErroSinteseVoz,
  SintetizadorDeVoz,
  VozDisponivel,
} from '../../types/sintetizador-de-voz';
import { CONFIGURACAO_VOZ_NATIVA } from './configuracao';
import { registrarLogVoz } from './log-voz';

type ControleSintese = {
  id: number;
  rejeitar: (erro: Error) => void;
};

function normalizarVoz(voz: Speech.Voice): VozDisponivel {
  return {
    identificador: voz.identifier,
    idioma: voz.language,
    nome: voz.name,
    qualidade:
      voz.quality === Speech.VoiceQuality.Enhanced
        ? 'aprimorada'
        : 'padrao',
  };
}

export function selecionarMelhorVozPtBr(
  vozes: VozDisponivel[],
  identificadorPreferencial?: string
) {
  const vozesPtBr = vozes.filter(
    (voz) => voz.idioma.toLowerCase() === 'pt-br'
  );

  return (
    vozesPtBr.find(
      (voz) => voz.identificador === identificadorPreferencial
    ) ??
    vozesPtBr.find((voz) => voz.qualidade === 'aprimorada') ??
    vozesPtBr[0]
  );
}

export class SintetizadorAndroid implements SintetizadorDeVoz {
  private proximoId = 0;
  private controleAtual: ControleSintese | null = null;
  private consultaVozes: Promise<VozDisponivel[]> | null = null;

  estaFalando() {
    return this.controleAtual !== null;
  }

  listarVozesDisponiveis() {
    if (!this.consultaVozes) {
      this.consultaVozes = Speech.getAvailableVoicesAsync()
        .then((vozes) => {
          const normalizadas = vozes.map(normalizarVoz);
          const vozesPtBr = normalizadas.filter(
            (voz) => voz.idioma.toLowerCase() === 'pt-br'
          );

          registrarLogVoz('vozes disponíveis', {
            quantidadePtBr: vozesPtBr.length,
            vozesPtBr,
          });

          return normalizadas;
        })
        .catch((erro) => {
          registrarLogVoz('erro', {
            etapa: 'listar-vozes',
            tipo: erro instanceof Error ? erro.name : 'desconhecido',
          });
          return [];
        });
    }

    return this.consultaVozes;
  }

  async falar(texto: string): Promise<void> {
    if (this.estaFalando()) {
      await this.parar();
    }

    const id = this.proximoId + 1;
    this.proximoId = id;

    return new Promise<void>((resolver, rejeitar) => {
      this.controleAtual = { id, rejeitar };

      void this.iniciarSintese(id, texto, resolver, rejeitar);
    });
  }

  private async iniciarSintese(
    id: number,
    texto: string,
    resolver: () => void,
    rejeitar: (erro: Error) => void
  ) {
    const vozes = await this.listarVozesDisponiveis();

    if (this.controleAtual?.id !== id) {
      registrarLogVoz('callback antigo ignorado', {
        id,
        etapa: 'selecao-voz',
      });
      return;
    }

    const voz = selecionarMelhorVozPtBr(
      vozes,
      CONFIGURACAO_VOZ_NATIVA.vozPreferencial
    );
    const callbackEhAtual = () => {
      if (this.controleAtual?.id === id) {
        return true;
      }

      registrarLogVoz('callback antigo ignorado', { id });
      return false;
    };

    registrarLogVoz('voz selecionada', {
      identificador: voz?.identificador ?? 'padrao-do-sistema',
      idioma: voz?.idioma ?? CONFIGURACAO_VOZ_NATIVA.idioma,
      nome: voz?.nome ?? 'padrao-do-sistema',
      qualidade: voz?.qualidade ?? 'padrao',
    });

    try {
      Speech.speak(texto, {
        language: CONFIGURACAO_VOZ_NATIVA.idioma,
        pitch: CONFIGURACAO_VOZ_NATIVA.pitch,
        rate: CONFIGURACAO_VOZ_NATIVA.rate,
        voice: voz?.identificador,
        onStart: () => {
          if (callbackEhAtual()) {
            registrarLogVoz('síntese iniciada', {
              id,
              caracteres: texto.length,
            });
          }
        },
        onDone: () => {
          if (!callbackEhAtual()) {
            return;
          }

          this.controleAtual = null;
          registrarLogVoz('conclusão natural', { id });
          resolver();
        },
        onStopped: () => {
          if (!callbackEhAtual()) {
            return;
          }

          this.controleAtual = null;
          registrarLogVoz('interrupção', { id });
          rejeitar(new ErroSinteseInterrompida());
        },
        onError: (erro) => {
          if (!callbackEhAtual()) {
            return;
          }

          this.controleAtual = null;
          registrarLogVoz('erro', {
            id,
            etapa: 'reproducao',
            tipo: erro.name,
          });
          rejeitar(new ErroSinteseVoz(erro));
        },
      });
    } catch (erro) {
      if (this.controleAtual?.id === id) {
        this.controleAtual = null;
      }
      registrarLogVoz('erro', {
        id,
        etapa: 'inicio',
        tipo: erro instanceof Error ? erro.name : 'desconhecido',
      });
      rejeitar(new ErroSinteseVoz(erro));
    }
  }

  async parar() {
    const controle = this.controleAtual;

    if (controle) {
      this.controleAtual = null;
      registrarLogVoz('interrupção', { id: controle.id });
      controle.rejeitar(new ErroSinteseInterrompida());
    }

    try {
      await Speech.stop();
    } catch (erro) {
      registrarLogVoz('erro', {
        etapa: 'parada',
        tipo: erro instanceof Error ? erro.name : 'desconhecido',
      });
      throw new ErroSinteseVoz(erro);
    }
  }
}
