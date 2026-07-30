import type {
  RespostaPortaDiagnosticoV1,
  SolicitacaoDiagnosticoV1,
} from '../../../contracts/diagnostico/v1';
import type { PortaDiagnostico } from '../../../types/diagnostico/porta-diagnostico';
import {
  ErroCredenciaisBackend,
  validarCabecalhosCredenciais,
} from './autenticacao-backend';
import type { ConfiguracaoPortaDiagnosticoHttpNormalizada } from './configuracao-porta-http';
import {
  criarControleRequisicao,
  ErroInterrupcaoRequisicao,
} from './controle-requisicao';
import {
  criarErroPortaDiagnostico,
  mapearStatusHttpParaErro,
} from './erros-http';
import {
  desserializarRespostaDiagnosticoV1,
  ErroDesserializacaoResposta,
  ErroSerializacaoSolicitacao,
  serializarSolicitacaoDiagnosticoV1,
} from './serializacao-contrato';

const ROTA_ANALISE_DIAGNOSTICO_V1 =
  '/v1/diagnosticos/analisar';
const IDENTIFICADOR_APLICACAO = 'flesch-assist-mobile';

export class PortaDiagnosticoHttp implements PortaDiagnostico {
  constructor(
    private readonly configuracao: ConfiguracaoPortaDiagnosticoHttpNormalizada,
  ) {}

  async analisar(
    solicitacao: SolicitacaoDiagnosticoV1,
    opcoes: Readonly<{ sinal?: AbortSignal }> = {},
  ): Promise<RespostaPortaDiagnosticoV1> {
    if (opcoes.sinal?.aborted) {
      return criarErroPortaDiagnostico(
        'CANCELADO',
        'A análise foi cancelada.',
        false,
        solicitacao.execucaoId,
      );
    }

    let corpo: string;
    try {
      corpo = serializarSolicitacaoDiagnosticoV1(solicitacao);
    } catch (erro) {
      if (erro instanceof ErroSerializacaoSolicitacao) {
        return criarErroPortaDiagnostico(
          'REQUISICAO_INVALIDA',
          'A solicitação de diagnóstico é inválida.',
          false,
          solicitacao.execucaoId,
        );
      }
      return criarErroPortaDiagnostico(
        'ERRO_INTERNO',
        'Não foi possível preparar a solicitação de diagnóstico.',
        false,
        solicitacao.execucaoId,
      );
    }

    const controle = criarControleRequisicao(
      this.configuracao.timeoutMs,
      opcoes.sinal,
    );
    let fase: 'credenciais' | 'fetch' | 'resposta' =
      'credenciais';

    try {
      const cabecalhosCredenciais = validarCabecalhosCredenciais(
        await controle.aguardar(
          this.configuracao.provedorCredenciais.obterCabecalhos(
            controle.sinal,
          ),
        ),
      );
      fase = 'fetch';
      const resposta = await controle.aguardar(
        this.configuracao.fetch(
          `${this.configuracao.urlBase}${ROTA_ANALISE_DIAGNOSTICO_V1}`,
          {
            method: 'POST',
            headers: {
              ...cabecalhosCredenciais,
              Accept: 'application/json',
              'Content-Type': 'application/json',
              'X-Execution-Id': solicitacao.execucaoId,
              'X-Flesch-Client': IDENTIFICADOR_APLICACAO,
            },
            body: corpo,
            signal: controle.sinal,
          },
        ),
      );
      fase = 'resposta';

      let respostaContrato: RespostaPortaDiagnosticoV1;
      try {
        respostaContrato = await controle.aguardar(
          desserializarRespostaDiagnosticoV1(
            resposta,
            this.configuracao.tamanhoMaximoRespostaBytes,
          ),
        );
      } catch (erro) {
        if (
          erro instanceof ErroInterrupcaoRequisicao ||
          controle.obterCausa()
        ) {
          throw erro;
        }
        if (!resposta.ok) {
          return mapearStatusHttpParaErro(
            resposta.status,
            solicitacao.execucaoId,
          );
        }
        if (erro instanceof ErroDesserializacaoResposta) {
          return criarErroPortaDiagnostico(
            'RESPOSTA_INVALIDA',
            'O serviço retornou uma resposta incompatível.',
            erro.motivo !== 'corpo_excessivo',
            solicitacao.execucaoId,
          );
        }
        throw erro;
      }

      if (resposta.ok) {
        return respostaContrato.sucesso
          ? respostaContrato
          : criarErroPortaDiagnostico(
              'RESPOSTA_INVALIDA',
              'O serviço retornou uma resposta incompatível.',
              true,
              solicitacao.execucaoId,
            );
      }

      return respostaContrato.sucesso
        ? mapearStatusHttpParaErro(
            resposta.status,
            solicitacao.execucaoId,
          )
        : respostaContrato;
    } catch (erro) {
      const causa = controle.obterCausa();
      if (
        erro instanceof ErroInterrupcaoRequisicao ||
        causa
      ) {
        return causa === 'timeout' ||
          (erro instanceof ErroInterrupcaoRequisicao &&
            erro.causa === 'timeout')
          ? criarErroPortaDiagnostico(
              'TEMPO_LIMITE',
              'A análise demorou mais do que o esperado.',
              true,
              solicitacao.execucaoId,
            )
          : criarErroPortaDiagnostico(
              'CANCELADO',
              'A análise foi cancelada.',
              false,
              solicitacao.execucaoId,
            );
      }
      if (erro instanceof ErroCredenciaisBackend) {
        return criarErroPortaDiagnostico(
          'SERVICO_INDISPONIVEL',
          'Não foi possível autenticar o aplicativo com o serviço.',
          false,
          solicitacao.execucaoId,
        );
      }
      if (fase === 'credenciais') {
        return criarErroPortaDiagnostico(
          'SERVICO_INDISPONIVEL',
          'Não foi possível autenticar o aplicativo com o serviço.',
          false,
          solicitacao.execucaoId,
        );
      }
      if (erro instanceof TypeError) {
        return criarErroPortaDiagnostico(
          'SERVICO_INDISPONIVEL',
          'Não foi possível acessar o serviço de diagnóstico.',
          true,
          solicitacao.execucaoId,
        );
      }
      return criarErroPortaDiagnostico(
        'ERRO_INTERNO',
        'Ocorreu uma falha interna ao acessar o diagnóstico.',
        false,
        solicitacao.execucaoId,
      );
    } finally {
      controle.limpar();
    }
  }
}
