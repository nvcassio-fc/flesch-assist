export type OperacaoAgenda =
  | 'listar'
  | 'criar'
  | 'preparar_cancelamento'
  | 'selecionar_cancelamento'
  | 'confirmar_cancelamento'
  | 'desistir_cancelamento';

export type EstadoAgenda =
  | 'sucesso'
  | 'vazio'
  | 'confirmacao'
  | 'selecao'
  | 'nao_encontrado'
  | 'sem_pendencia'
  | 'opcao_invalida'
  | 'entrada_invalida'
  | 'erro';

export type ItemAgenda = {
  id: string;
  titulo: string;
  inicio: string;
  horario: string;
};

export type ResultadoAgenda = {
  operacao: OperacaoAgenda;
  estado: EstadoAgenda;
  titulo?: string;
  eventos: ItemAgenda[];
  texto: string;
};
