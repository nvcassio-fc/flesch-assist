import { CasoDeUsoAnalisarDiagnostico } from '../aplicacao/diagnostico/caso-de-uso-analisar-diagnostico';
import type { AnalisadorDiagnostico } from '../aplicacao/diagnostico/caso-de-uso-analisar-diagnostico';
import { PoliticaSegurancaDiagnosticoV1 } from '../dominio/diagnostico/politica-seguranca-diagnostico';
import type { ProvedorDiagnostico } from '../dominio/diagnostico/provedor-diagnostico';
import type { AutenticadorRequisicao } from '../http/autenticacao/autenticador-requisicao';
import type { RegistroOperacional } from '../observabilidade/registro-operacional';
import { registroOperacionalNulo } from '../observabilidade/registro-operacional';

export type ComposicaoBackend = Readonly<{
  autenticador: AutenticadorRequisicao;
  casoDeUso: AnalisadorDiagnostico;
  provedor: ProvedorDiagnostico;
  registroOperacional: RegistroOperacional;
}>;

export type OpcoesComposicaoBackend = Readonly<{
  autenticador: AutenticadorRequisicao;
  provedor: ProvedorDiagnostico;
  deadlineMs?: number;
  registroOperacional?: RegistroOperacional;
}>;

export function criarComposicaoBackend(
  opcoes: OpcoesComposicaoBackend,
): ComposicaoBackend {
  return {
    autenticador: opcoes.autenticador,
    provedor: opcoes.provedor,
    casoDeUso: new CasoDeUsoAnalisarDiagnostico(
      opcoes.provedor,
      new PoliticaSegurancaDiagnosticoV1(),
      opcoes.deadlineMs,
    ),
    registroOperacional:
      opcoes.registroOperacional ?? registroOperacionalNulo,
  };
}

export function composicaoBackendEstaPronta(
  composicao: ComposicaoBackend,
) {
  return (
    typeof composicao?.autenticador?.autenticar === 'function' &&
    typeof composicao?.casoDeUso?.executar === 'function' &&
    typeof composicao?.provedor?.analisar === 'function' &&
    typeof composicao?.registroOperacional?.registrar === 'function'
  );
}
