import { createHmac } from 'node:crypto';

const PREFIXO_SAFETY_IDENTIFIER = 'flesch_ai_';

export function criarSafetyIdentifier(
  sessaoId: string,
  segredo: string,
) {
  const resumo = createHmac('sha256', segredo)
    .update(sessaoId, 'utf8')
    .digest('base64url');
  return `${PREFIXO_SAFETY_IDENTIFIER}${resumo}`;
}
