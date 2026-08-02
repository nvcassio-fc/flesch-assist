# Etapa 3.1.3D — operação segura do backend

## Composição

A composição implantável é fail-closed: lê e valida todo o ambiente, constrói autenticação, controles locais, observabilidade e o cliente OpenAI e somente então abre a porta. A construção do SDK não faz requisição externa. Build, testes, smoke, `/health` e `/ready` não chamam a OpenAI.

`/health` é liveness constante e deliberadamente não consulta a composição. `/ready` inspeciona apenas estado local e fica indisponível durante o desligamento.

## Autenticação provisória

Somente `static_bearer` é aceita nesta etapa. O token tem no mínimo 32 bytes, é comparado em tempo constante e identifica um cliente operacional configurado. A ausência de estratégia ou segredo seguro impede a inicialização. Não existe modo desabilitado. JWT/JWKS e Supabase permanecem fora do escopo.

## Identificadores

Cada requisição recebe um `requestId` gerado pelo backend e devolvido em `X-Request-Id`. Ele é distinto de `sessaoId`, `execucaoId` e `idCorrelacao` e serve apenas para logs, rastreamento e suporte. Não entra no contrato de diagnóstico nem no prompt.

## Limites e custo

O `RateLimiter` é uma porta por `clienteId`; a implementação inicial usa janelas em memória e pode ser substituída por Redis. Concorrência e orçamento também são locais, sem fila ilimitada. Reinícios e múltiplas instâncias não compartilham contadores, portanto esses controles não são suficientes para produção distribuída.

Custos usam inteiros em microdólares e preços explícitos por milhão de tokens. O orçamento reserva conservadoramente o máximo de saída antes da execução. A evolução deverá reconciliar a reserva com os campos de uso retornados pelo provedor, sem registrar conteúdo.

## Segredos

API key, token bearer e segredo HMAC devem ser distintos. Nunca registrar ambiente, cabeçalhos de autenticação, corpos, prompt, resposta, `sessaoId` ou `execucaoId`. `.env` permanece ignorado; `.env.example` contém apenas marcadores fictícios. A rotação é feita substituindo o segredo no ambiente e reiniciando a instância de forma controlada.

## Ciclo de vida

`SIGTERM` e `SIGINT` retiram readiness, param novas conexões, fecham conexões ociosas e aguardam drenagem até o timeout. Ao excedê-lo, conexões restantes são encerradas.

## Streaming futuro

`ProvedorDiagnostico` representa hoje uma resposta única. Essa porta não deve ser usada para impor buffering a adaptadores futuros: streaming deverá entrar por uma porta paralela ou evolução compatível, preservando o contrato atual para consumidores não-streaming.

## Variáveis

Consulte `backend/.env.example`. Todos os valores secretos devem vir de um cofre ou mecanismo equivalente. Preços precisam ser revisados operacionalmente antes de homologação. A composição não valida chaves externamente no startup.

## Restrições

Não há chamada real à OpenAI nesta etapa, implantação pública, integração com aplicativo, login, Supabase, JWT/JWKS, ferramenta, card, interface, memória ou persistência.
