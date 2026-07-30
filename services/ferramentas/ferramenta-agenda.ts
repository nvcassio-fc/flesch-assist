import { Ferramenta } from '../../types/ferramentas/ferramenta';
import {
  cancelarEventoPorHorarioEstruturado,
  confirmarCancelamentoEstruturado,
  criarEventoNaturalEstruturado,
  desistirDoCancelamentoEstruturado,
  listarEventosHojeEstruturado,
  selecionarEventoParaCancelamentoEstruturado,
} from '../agenda';
import { adaptarRespostaDaAgenda } from '../adaptadores/adaptador-agenda';

type ArgumentosAgenda = Readonly<Record<string, unknown>>;

function obterComando(argumentos: ArgumentosAgenda) {
  if (typeof argumentos.comando !== 'string') {
    throw new Error('Comando ausente para a ferramenta Agenda.');
  }

  return argumentos.comando;
}

export const ferramentaAgenda: Ferramenta<ArgumentosAgenda> = {
  metadados: Object.freeze({
    id: 'agenda',
    nome: 'Agenda',
    descricao: 'Consulta e administra compromissos do calendário local.',
    categoria: 'produtividade',
    prioridade: 100,
    confirmacao: 'conforme_acao',
    funcionaOffline: true,
    dependeDeBackend: false,
    usaIA: false,
  }),

  async executar(chamada) {
    switch (chamada.acao) {
      case 'listar':
        return adaptarRespostaDaAgenda(
          await listarEventosHojeEstruturado()
        );
      case 'criar':
        return adaptarRespostaDaAgenda(
          await criarEventoNaturalEstruturado(
            obterComando(chamada.argumentos)
          )
        );
      case 'preparar_cancelamento':
        return adaptarRespostaDaAgenda(
          await cancelarEventoPorHorarioEstruturado(
            obterComando(chamada.argumentos)
          )
        );
      case 'selecionar_cancelamento':
        return adaptarRespostaDaAgenda(
          selecionarEventoParaCancelamentoEstruturado(
            obterComando(chamada.argumentos)
          )
        );
      case 'confirmar_cancelamento':
        return adaptarRespostaDaAgenda(
          await confirmarCancelamentoEstruturado()
        );
      case 'desistir_cancelamento':
        return adaptarRespostaDaAgenda(
          desistirDoCancelamentoEstruturado()
        );
      default:
        throw new Error(
          `Ação de agenda não suportada: ${chamada.acao}.`
        );
    }
  },
};
