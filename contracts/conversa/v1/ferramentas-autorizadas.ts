import { NOMES_FERRAMENTAS_OBD_V1 } from './obd';

export type DefinicaoFerramentaConversaV1 = Readonly<{
  nome: string;
  descricao: string;
  parametros: Readonly<Record<string, unknown>>;
}>;

const semArgumentos = Object.freeze({
  type: 'object', properties: Object.freeze({}), required: Object.freeze([]), additionalProperties: false,
});
const comandoObrigatorio = Object.freeze({
  type: 'object',
  properties: Object.freeze({ comando: Object.freeze({ type: 'string', description: 'Comando original do usuario.' }) }),
  required: Object.freeze(['comando']),
  additionalProperties: false,
});

export const NOMES_FERRAMENTAS_RESTAURADAS_V1 = Object.freeze([
  'agenda_listar',
  'data_hora_atual',
  'clima_atual',
] as const);

export const NOMES_FERRAMENTAS_EXECUTAVEIS_APP_V1 = Object.freeze([
  ...NOMES_FERRAMENTAS_RESTAURADAS_V1,
  ...NOMES_FERRAMENTAS_OBD_V1,
] as const);

export const FERRAMENTAS_CONVERSACIONAIS_V1: readonly DefinicaoFerramentaConversaV1[] = Object.freeze([
  { nome: 'obd_status', descricao: 'Consulta somente o estado da sessão VCI já conectada pelo usuário no aplicativo: conexão, inicialização, protocolo, polling e disponibilidade/idade dos dados. Não conecta ou inicializa automaticamente. Sem argumentos.', parametros: semArgumentos },
  { nome: 'obd_ler_dtcs', descricao: 'Lê os DTCs reais confirmados, pendentes e permanentes do veículo usando a sessão VCI já pronta no aplicativo. Somente leitura; nunca apaga códigos ou executa Mode 04. Se não estiver pronta, retorna o estado para o usuário conectar/inicializar. Sem argumentos.', parametros: semArgumentos },
  { nome: 'obd_snapshot_dados_atuais', descricao: 'Consulta parâmetros reais atuais do veículo na sessão VCI do aplicativo: RPM, velocidade, temperaturas, MAP, MAF, carga, correções de combustível, borboleta e tensão quando suportados. Retorna captura, idade e PIDs não suportados; não invente dados ausentes nem trate dados antigos como atuais. Não conecta automaticamente. Sem argumentos.', parametros: semArgumentos },
  { nome: 'agenda_listar', descricao: 'Lista compromissos no período solicitado, resolvido pelo relógio e fuso do aparelho. Copie o período do usuário sem converter datas relativas. Sem período consulta hoje. Informe as datas e o período retornado, inclusive se vazio.', parametros: { type: 'object', properties: { periodo: { type: 'string', description: 'Expressão original: ontem, amanhã, sexta-feira, semana passada, próxima semana, próximos compromissos (de agora ao fim do 30º dia), data DD/MM/AAAA ou intervalo de 10 a 15 de setembro. Semana: segunda a domingo. Dia da semana sem qualificador: próxima ocorrência, incluindo hoje. Ano omitido: ano do aparelho. Não omita período explícito nem o substitua por hoje.' } }, required: [], additionalProperties: false } },
  { nome: 'agenda_criar', descricao: 'Cria um compromisso quando o usuario pediu explicitamente para agendar.', parametros: comandoObrigatorio },
  { nome: 'agenda_preparar_cancelamento', descricao: 'Localiza compromissos e prepara cancelamento sem efetiva-lo.', parametros: comandoObrigatorio },
  { nome: 'agenda_selecionar_cancelamento', descricao: 'Seleciona uma opcao de cancelamento previamente apresentada.', parametros: comandoObrigatorio },
  { nome: 'agenda_confirmar_cancelamento', descricao: 'Efetiva cancelamento previamente preparado somente apos confirmacao explicita do usuario.', parametros: semArgumentos },
  { nome: 'agenda_desistir_cancelamento', descricao: 'Descarta um cancelamento pendente.', parametros: semArgumentos },
  { nome: 'diagnostico_analisar', descricao: 'Executa a triagem automotiva existente pelo contrato Diagnostico V1.', parametros: semArgumentos },
  { nome: 'data_hora_atual', descricao: 'Informa a data e a hora atuais do dispositivo.', parametros: semArgumentos },
  { nome: 'clima_atual', descricao: 'Consulta a temperatura e as condicoes meteorologicas atuais na localizacao do dispositivo.', parametros: semArgumentos },
]);

export const NOMES_FERRAMENTAS_CONVERSACIONAIS_V1 = Object.freeze(FERRAMENTAS_CONVERSACIONAIS_V1.map(({ nome }) => nome));
