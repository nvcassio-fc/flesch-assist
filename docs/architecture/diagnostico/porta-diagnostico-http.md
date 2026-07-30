# Porta de diagnóstico HTTP

## Status e escopo

Esta camada implementa `PortaDiagnostico` sobre HTTP sem conectá-la ao sistema
de ferramentas. Ela não implementa backend, provedor de IA, autenticação
definitiva, interface visual ou comportamento de diagnóstico.

```text
FerramentaDiagnostico futura
          ↓
PortaDiagnostico
          ↓
PortaDiagnosticoHttp
          ↓
POST /v1/diagnosticos/analisar
          ↓
Backend
```

A ferramenta futura dependerá somente de `PortaDiagnostico`. A implementação
concreta é criada por fábrica e não expõe detalhes de transporte aos
consumidores.

## Endpoint

A rota interna é centralizada em uma única constante:

```text
/v1/diagnosticos/analisar
```

O corpo da requisição é `SolicitacaoDiagnosticoV1`. A resposta deve usar a
união discriminada `RespostaPortaDiagnosticoV1`.

Um HTTP 2xx exige `sucesso: true`. Em respostas não 2xx, um erro V1 válido é
preservado. Corpos ausentes, excessivos, inválidos ou incompatíveis são
convertidos para erros locais tipados.

## Autenticação

A porta não fixa `Authorization`, esquema Bearer ou qualquer outro mecanismo.
`ProvedorCredenciaisBackend` fornece um conjunto de cabeçalhos por solicitação.
Isso permite evolução para tokens de sessão, cabeçalhos proprietários ou
renovação de credencial sem alterar a porta.

O provedor não pode substituir cabeçalhos operacionais reservados, incluindo:

- `Accept`;
- `Content-Type`;
- `Content-Length`;
- `Host`;
- `X-Execution-Id`;
- `X-Flesch-Client`.

Cabeçalhos vazios, contendo quebra de linha ou com nome inválido são rejeitados
antes da chamada HTTP. Nenhuma credencial padrão é embutida no aplicativo.

## Identificação e correlação

Cada requisição inclui:

```text
X-Flesch-Client: flesch-assist-mobile
X-Execution-Id: <execucaoId>
```

O identificador da aplicação não contém dados pessoais ou sensíveis.

`execucaoId` foi projetado para permitir futura idempotência no backend. A
Etapa 3.1.2 usa o campo apenas para correlação: não envia `Idempotency-Key`, não
deduplica requisições e não presume que o backend já implemente idempotência.

## Timeout

O timeout padrão é 45 segundos e pode ser configurado por instância.

A POC da Etapa 3.1.0 observou aproximadamente 22 segundos de inicialização a
frio no plano gratuito, além do tempo da chamada de IA. Quinze segundos poderia
cancelar solicitações saudáveis antes que o backend estivesse pronto. Quarenta
e cinco segundos acomoda inicialização a frio e variação de rede, mantendo um
limite explícito.

O timeout cobre obtenção de credenciais, envio e leitura da resposta.

## Cancelamento

A porta combina um `AbortController` interno com o `AbortSignal` externo:

- sinal já cancelado impede autenticação e rede;
- cancelamento externo produz `CANCELADO`;
- timer interno produz `TEMPO_LIMITE`;
- o primeiro evento terminal vence;
- timers e listeners são removidos ao final;
- callbacks posteriores não alteram o resultado devolvido.

Não há dependência de `AbortSignal.any()`.

## Limite de resposta

O limite padrão é 512 KiB e pode ser configurado por instância.

Quando `Content-Length` estiver disponível, o tamanho é rejeitado antes da
leitura. Depois da leitura, o conteúdo é contado novamente em bytes UTF-8. Essa
segunda validação protege contra cabeçalho ausente ou incorreto.

## Política de retry

Não existe retry automático.

Mesmo uma análise sem efeito colateral pode consumir uma nova chamada de IA.
Sem idempotência garantida pelo backend, repetir silenciosamente criaria risco
de custo duplicado e respostas concorrentes.

Erros recuperáveis usam `podeTentarNovamente: true`, mas uma nova tentativa
dependerá de ação explícita em etapa futura.

## Segurança e logs

Esta camada não produz logs atualmente.

Qualquer observabilidade futura deverá registrar somente metadados
operacionais, como:

- `execucaoId`;
- duração;
- status HTTP;
- categoria de erro;
- quantidade de bytes;
- ocorrência de timeout ou cancelamento.

É proibido registrar:

- conteúdo da pergunta;
- sintomas;
- resumo;
- hipóteses;
- `textoFalado`;
- cabeçalhos de credencial;
- token;
- corpo integral da requisição ou resposta.

A porta não conhece chave OpenAI, prompt, modelo, SDK de IA ou detalhes internos
do backend.

## Mapeamento de falhas

| Condição | Código público |
| --- | --- |
| Solicitação inválida, HTTP 400/413/422 | `REQUISICAO_INVALIDA` |
| HTTP 408/504 ou timeout local | `TEMPO_LIMITE` |
| HTTP 429 | `LIMITE_ATINGIDO` |
| HTTP 401/403 | `SERVICO_INDISPONIVEL` |
| HTTP 5xx ou falha de rede | `SERVICO_INDISPONIVEL` |
| JSON ou contrato inválido | `RESPOSTA_INVALIDA` |
| Cancelamento externo | `CANCELADO` |
| Falha interna inesperada | `ERRO_INTERNO` |

Quando um status não 2xx contém um `ErroDiagnosticoV1` válido, o erro do backend
é preservado.

## Fora do escopo

- backend definitivo;
- OpenAI;
- cliente autenticador concreto;
- armazenamento de token;
- `FerramentaDiagnostico`;
- registro, roteamento, planejador ou executor;
- cards, interface e navegação;
- persistência;
- retry e idempotência efetiva.
