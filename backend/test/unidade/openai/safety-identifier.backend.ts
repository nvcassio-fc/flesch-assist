import { describe, expect, it } from 'vitest';

import { criarSafetyIdentifier } from '../../../src/infra/diagnostico/openai/safety-identifier';

describe('safety_identifier', () => {
  it('deriva identificador estável por HMAC sem revelar a sessão', () => {
    const segredo = 'segredo-de-teste-com-mais-de-32-bytes';
    const sessao = 'sessao-confidencial-123';

    const primeiro = criarSafetyIdentifier(sessao, segredo);
    const segundo = criarSafetyIdentifier(sessao, segredo);

    expect(primeiro).toBe(segundo);
    expect(primeiro).toMatch(/^flesch_ai_[A-Za-z0-9_-]{43}$/);
    expect(primeiro).not.toContain(sessao);
  });

  it('muda quando sessão ou segredo mudam', () => {
    const segredo = 'segredo-de-teste-com-mais-de-32-bytes';

    expect(criarSafetyIdentifier('sessao-a', segredo)).not.toBe(
      criarSafetyIdentifier('sessao-b', segredo),
    );
    expect(criarSafetyIdentifier('sessao-a', segredo)).not.toBe(
      criarSafetyIdentifier(
        'sessao-a',
        'outro-segredo-com-mais-de-trinta-e-dois-bytes',
      ),
    );
  });
});
