# Etapa 3.1.0 — Validação de infraestrutura

## Status

Concluída e aprovada em 30 de julho de 2026.

Esta prova de conceito validou a infraestrutura necessária para a futura
FerramentaDiagnostico, sem introduzir contratos definitivos da Etapa 3.1.1 e
sem integrar o backend temporário ao pipeline de ferramentas da Etapa 3.0.

## Objetivos validados

- comunicação Aplicativo → Backend → OpenAI;
- chave OpenAI restrita ao ambiente do backend;
- backend Node.js com TypeScript hospedado no Render;
- health check público;
- coleta de latência, tokens e custo;
- limites temporários de quantidade de chamadas e orçamento;
- tratamento automatizado de autorização, entrada inválida, timeout e
  indisponibilidade do provedor;
- isolamento completo da POC em relação ao comportamento público do aplicativo.

## Infraestrutura utilizada

| Item | Valor |
| --- | --- |
| Hospedagem | Render |
| Serviço temporário | `flesch-assist-poc-3-1-0` |
| Região | Oregon (US West) |
| Plano | Free |
| URL | `https://flesch-assist-poc-3-1-0.onrender.com` |
| Runtime | Node.js com TypeScript |
| Modelo experimental | `gpt-5.6-luna` |
| Branch temporária | `codex/poc-etapa-3.1.0` |
| Commit temporário | `17890c520dfa6d2c2758184d60d3808fd6c4d11d` |
| Persistência | Nenhuma |
| Autenticação | Token temporário da POC |
| Limite de chamadas | 10 por processo |
| Limite interno de custo | US$ 0,25 por processo |

## Endpoints temporários

### `GET /health`

Resposta validada:

```json
{
  "status": "ok",
  "etapa": "3.1.0",
  "persistencia": false
}
```

### `POST /poc/openai`

Endpoint temporário protegido por bearer token. Recebe uma mensagem curta,
consulta o modelo configurado no backend e devolve resposta e métricas da
chamada. Não constitui contrato definitivo do backend.

## Resultado da chamada experimental

Foi realizada exatamente uma chamada real com a mensagem:

```text
Responda apenas: conexão confirmada.
```

| Métrica | Valor |
| --- | ---: |
| Resposta | `conexão confirmada.` |
| Modelo retornado | `gpt-5.6-luna` |
| Latência OpenAI | 2.724 ms |
| Latência do backend | 2.725 ms |
| Latência total do cliente | 3.521 ms |
| Tokens de entrada | 44 |
| Tokens de saída | 10 |
| Custo estimado | US$ 0,000104 |
| Chamadas realizadas | 1 de 10 |

Como houve apenas uma chamada real, as latências mínima, média e máxima da
OpenAI são todas de 2.724 ms. O custo total observado foi US$ 0,000104, abaixo
do teto interno de US$ 0,25.

A latência total foi medida executando o mesmo módulo cliente consumido pelo
painel do Dev Client. Não foi feita uma segunda chamada física no celular, para
preservar o limite definido. Portanto, esse valor comprova o tempo total do
cliente da POC, mas não deve ser tratado como medição definitiva de rede móvel.

O primeiro health check levou 21.876 ms por causa da inicialização a frio do
serviço no plano Free. Chamadas após o aquecimento não tiveram esse atraso.

## Segurança e isolamento

- `OPENAI_API_KEY` existiu somente nas variáveis de ambiente do Render;
- nenhuma chave OpenAI foi incluída no aplicativo, terminal, repositório ou
  relatório;
- o aplicativo recebeu somente a URL do backend e o token temporário da POC;
- `.env.local` permaneceu ignorado pelo Git;
- mensagens de erro do backend não expõem detalhes internos do provedor;
- os testes locais usaram provedor simulado e não consumiram créditos;
- a rota `/poc-infra` não foi vinculada à navegação normal;
- a tela principal, a agenda e o pipeline da Etapa 3.0 não foram alterados.

O bearer token da POC é apenas uma barreira temporária. Ele não representa a
estratégia definitiva de autenticação.

## Validação automatizada

- TypeScript do aplicativo: aprovado;
- TypeScript do backend: aprovado;
- build do backend: aprovado;
- lint do aplicativo: aprovado;
- lint do backend: aprovado;
- suíte completa: 127 testes aprovados;
- testes específicos da POC: 8 aprovados;
- `git diff --check`: aprovado;
- dependências de produção do backend: nenhuma vulnerabilidade conhecida.

Os testes específicos cobriram health check, custo, autorização, validação de
entrada, limite de chamadas, timeout sanitizado e integração do cliente
temporário. Timeout e demais erros do provedor foram simulados; não foram
provocados por chamadas reais.

## Ocorrência durante a implantação

O primeiro build falhou porque `NODE_ENV=production` fez o `npm ci` omitir as
dependências de desenvolvimento necessárias para compilar TypeScript.

O comando de build do serviço foi ajustado de:

```text
npm ci && npm run build
```

para:

```text
npm ci --include=dev && npm run build
```

O comando de execução permaneceu:

```text
npm start
```

Após o ajuste, o build, a inicialização e o health check foram concluídos com
sucesso. Essa decisão é operacional da POC e não define o processo definitivo
de entrega do backend.

## Decisões confirmadas

1. O aplicativo não deve conhecer nem transportar a chave OpenAI.
2. Integrações com a OpenAI devem ocorrer exclusivamente por backend.
3. Modelo, timeout e preços usados no cálculo devem ser configuráveis no
   backend.
4. Respostas do backend devem incluir métricas úteis para observabilidade e
   controle de custo, sem expor segredos.
5. Contratos definitivos e versionados serão definidos somente na Etapa 3.1.1.
6. O backend definitivo deve permanecer desacoplado do aplicativo, mesmo que
   ambos sejam mantidos inicialmente sob o mesmo controle de versão.
7. Limites em memória são insuficientes para produção porque reiniciam junto
   com o processo; foram aceitos apenas para esta POC.
8. O plano Free é adequado para a validação, mas sua inicialização a frio não
   representa a latência esperada de uma experiência definitiva.

## Itens reaproveitáveis

- padrão App → Backend → OpenAI;
- isolamento de credenciais;
- health check;
- medição de latência e uso de tokens;
- cálculo configurável de custo;
- timeout e sanitização de erros;
- injeção de um processador simulado nos testes.

Esses aprendizados podem orientar a implementação definitiva, mas o código
temporário não deve ser copiado ou promovido automaticamente.

## Itens a descartar

- serviço temporário do Render;
- endpoint `/poc/openai`;
- rota e painel `/poc-infra`;
- token temporário;
- `.env.local` da POC;
- branch local e remota `codex/poc-etapa-3.1.0`.

A branch temporária não deve ser mesclada nem utilizada por cherry-pick. O
descarte deve ocorrer somente após autorização explícita e confirmação de que
este relatório permanente está preservado.
