import type { RespostaPortaDiagnosticoV1 } from '../../contracts/diagnostico/v1';
import type { RespostaDiagnostico } from '../../types/resposta-diagnostico';

export function adaptarRespostaDiagnostico(
  resposta: RespostaPortaDiagnosticoV1,
): RespostaDiagnostico {
  if (resposta.sucesso) {
    return {
      tipo: 'diagnostico',
      texto: resposta.resultado.resumo,
      textoFalado: resposta.resultado.textoFalado,
      erro: false,
      estado: resposta.resultado.estado,
      resultado: resposta.resultado,
    };
  }
  return {
    tipo: 'diagnostico',
    texto: resposta.erro.mensagem,
    textoFalado:
      resposta.erro.codigo === 'CANCELADO'
        ? ''
        : resposta.erro.mensagem,
    erro: true,
    falha: resposta.erro,
  };
}
