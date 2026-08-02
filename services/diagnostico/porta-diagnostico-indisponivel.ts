import { VERSAO_CONTRATO_DIAGNOSTICO_V1 } from '../../contracts/diagnostico/v1';
import type { PortaDiagnostico } from '../../types/diagnostico/porta-diagnostico';

export class PortaDiagnosticoIndisponivel implements PortaDiagnostico {
  async analisar() {
    return {
      sucesso: false,
      erro: {
        versao: VERSAO_CONTRATO_DIAGNOSTICO_V1,
        codigo: 'SERVICO_INDISPONIVEL',
        mensagem:
          'O diagnóstico ainda não está habilitado neste ambiente.',
        podeTentarNovamente: false,
      },
    } as const;
  }
}
