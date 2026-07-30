export type EstadoVoz =
  | 'ocioso'
  | 'escutando'
  | 'processando'
  | 'falando'
  | 'erro';

export type ErroEntradaVoz =
  | 'permissao_negada'
  | 'permissao_bloqueada'
  | 'servico_indisponivel'
  | 'sem_fala'
  | 'reconhecimento'
  | 'tts';
