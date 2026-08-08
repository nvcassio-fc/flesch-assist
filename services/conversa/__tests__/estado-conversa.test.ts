import { describe, expect, it } from 'vitest';

import {
  adicionarRespostaDoSistema,
  cancelarTurno,
  concluirTurno,
  criarEstadoConversa,
  iniciarTurno,
} from '../estado-conversa';
import { criarRespostaConversa } from '../../../types/resposta-assistente';

const saudacao = criarRespostaConversa({
  texto: 'Olá, pronto para ajudar.',
  textoFalado: 'Olá, pronto para ajudar.',
});
const resposta = criarRespostaConversa({
  texto: 'Resposta recebida.',
  textoFalado: 'Resposta recebida.',
});

describe('estado da conversa', () => {
  it('inicia com a saudação do assistente', () => {
    const estado = criarEstadoConversa(saudacao, '2026-08-08T10:00:00.000Z');

    expect(estado.mensagens).toHaveLength(1);
    expect(estado.mensagens[0]).toMatchObject({ papel: 'assistente', resposta: saudacao });
    expect(estado.turnos).toEqual([]);
    expect(estado.turnoAtivo).toBeNull();
  });

  it('mantém texto e voz no mesmo histórico em ordem cronológica', () => {
    let estado = criarEstadoConversa(saudacao);
    estado = iniciarTurno(estado, 'Primeira mensagem', 'texto');
    const primeiro = estado.turnoAtivo!;
    estado = concluirTurno(estado, primeiro.id, primeiro.geracao, resposta);
    estado = iniciarTurno(estado, 'Segunda mensagem', 'voz');
    const segundo = estado.turnoAtivo!;
    estado = concluirTurno(estado, segundo.id, segundo.geracao, resposta);

    expect(estado.mensagens.map((mensagem) => mensagem.papel)).toEqual([
      'assistente',
      'usuario',
      'assistente',
      'usuario',
      'assistente',
    ]);
    expect(estado.mensagens[1]).toMatchObject({ origem: 'texto' });
    expect(estado.mensagens[3]).toMatchObject({ origem: 'voz' });
    expect(estado.turnos.map((turno) => turno.estado)).toEqual(['concluido', 'concluido']);
  });

  it('não inicia outro turno enquanto existe processamento', () => {
    const estado = iniciarTurno(criarEstadoConversa(saudacao), 'Em andamento', 'texto');

    expect(iniciarTurno(estado, 'Concorrente', 'voz')).toBe(estado);
  });

  it('descarta resposta tardia depois do cancelamento', () => {
    let estado = iniciarTurno(criarEstadoConversa(saudacao), 'Cancelar', 'texto');
    const turno = estado.turnoAtivo!;
    estado = cancelarTurno(estado, turno.id, turno.geracao);
    const cancelado = estado;
    estado = concluirTurno(estado, turno.id, turno.geracao, resposta);

    expect(estado).toBe(cancelado);
    expect(estado.mensagens).toHaveLength(2);
    expect(estado.turnos[0].estado).toBe('cancelado');
  });

  it('descarta resposta pertencente a outra geração', () => {
    const estado = iniciarTurno(criarEstadoConversa(saudacao), 'Mensagem', 'texto');
    const turno = estado.turnoAtivo!;

    expect(concluirTurno(estado, turno.id, turno.geracao + 1, resposta)).toBe(estado);
  });

  it('acrescenta falhas de voz como mensagens do assistente', () => {
    const estado = criarEstadoConversa(saudacao);
    const atualizado = adicionarRespostaDoSistema(estado, resposta);

    expect(atualizado.mensagens).toHaveLength(2);
    expect(atualizado.mensagens[1]).toMatchObject({ papel: 'assistente', resposta });
  });

  it('preserva eventos de ferramenta no turno concluído sem alterar a mensagem', () => {
    let estado = iniciarTurno(criarEstadoConversa(saudacao), 'Executar', 'texto');
    const turno = estado.turnoAtivo!;
    const eventos = [
      { tipo: 'resposta_concluida' as const, resposta },
    ];
    estado = concluirTurno(
      estado,
      turno.id,
      turno.geracao,
      resposta,
      '2026-08-08T10:00:00.000Z',
      eventos
    );

    expect(estado.turnos[0].eventos).toEqual(eventos);
    expect(estado.mensagens.at(-1)).toMatchObject({ papel: 'assistente', resposta });
  });
});
