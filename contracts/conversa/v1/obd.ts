export const NOMES_FERRAMENTAS_OBD_V1 = Object.freeze([
  'obd_status',
  'obd_ler_dtcs',
  'obd_snapshot_dados_atuais',
] as const);

export type NomeFerramentaObdV1 = typeof NOMES_FERRAMENTAS_OBD_V1[number];

export function ehFerramentaObdV1(nome: string): nome is NomeFerramentaObdV1 {
  return (NOMES_FERRAMENTAS_OBD_V1 as readonly string[]).includes(nome);
}

/** Nenhuma ferramenta OBD aceita comandos, endereços ou opções de conexão. */
export function validarArgumentosFerramentaObdV1(nome: string, argumentos: unknown): boolean {
  return ehFerramentaObdV1(nome)
    && argumentos !== null
    && typeof argumentos === 'object'
    && !Array.isArray(argumentos)
    && Object.keys(argumentos).length === 0;
}

export const INSTRUCOES_FERRAMENTAS_OBD_V1 = `Para dados reais do veículo conectado, use somente as ferramentas obd_* disponíveis: obd_status consulta a conexão, obd_ler_dtcs consulta DTCs confirmados, pendentes e permanentes, e obd_snapshot_dados_atuais consulta os parâmetros atuais, como RPM, temperatura do motor, MAP e correções de combustível.
Essas ferramentas são de leitura e executadas no aplicativo sobre a mesma sessão VCI estabelecida pelo usuário. Nunca conecte ou inicialize o adaptador automaticamente, envie comandos Bluetooth/AT/OBD ou apague DTCs (Mode 04).
Não invente medições, códigos, conexão ou estado do veículo. Se estiver desconectado ou não inicializado, peça ao usuário que conecte ou inicialize na tela ELM327 / VCI. Informe indisponibilidade, PIDs não suportados e idade de dados antigos; não descreva um snapshot antigo como atual.
Distinga VCI desconectado, conectado mas não inicializado, ausência de snapshot e PID não suportado. Respeite capturadoEm, idadeMs, idadesPorPid e desatualizado quando fornecidos; ausência de um valor não significa zero nem ausência de falhas.
Interprete somente os dados retornados. Um valor isolado não prova uma causa definitiva; apresente hipóteses com prudência e sugira próximos testes quando apropriado.
Perguntas gerais, cálculos simples e explicações conceituais automotivas não exigem consultar o VCI. Solicite obd_* quando o usuário pedir o estado ou os dados reais do veículo, e responda somente depois do resultado da ferramenta.`;
