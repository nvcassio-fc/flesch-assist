# Backend do Flesch Assist

## Estado atual

O backend permanece isolado do aplicativo Expo e compartilha somente a
fronteira canônica de diagnóstico V1. A Etapa 3.1.3C adiciona a implementação
OpenAI de `ProvedorDiagnostico`. A Etapa 3.1.3D adiciona uma composição
implantável fail-closed, autenticação provisória segura e controles operacionais,
sem realizar chamadas externas durante build, testes, smoke test ou probes.

O servidor usa `node:http`. As regras de aplicação e domínio não importam o
adaptador HTTP, permitindo substituir o transporte futuramente sem alterar o
caso de uso, a política de segurança ou `ProvedorDiagnostico`.

## Contratos compartilhados

A única fonte dos contratos de diagnóstico V1 é:

```text
contracts/diagnostico/v1/index.ts
```

O backend importa essa fronteira pelo alias:

```text
@flesch/contracts/diagnostico/v1
```

TypeScript, Vitest e tsup resolvem o alias diretamente para a fonte canônica.
Não existe cópia dos contratos em `backend/`. O bundle incorpora os módulos
canônicos usados e não depende dos fontes do aplicativo em runtime.

## Fluxo da Etapa 3.1.3B

```text
POST /v1/diagnosticos/analisar
        ↓
limite de corpo e correlação
        ↓
AutenticadorRequisicao
        ↓
parsing e validação canônica V1
        ↓
conferência de X-Execution-Id
        ↓
CasoDeUsoAnalisarDiagnostico
        ↓
ProvedorDiagnostico falso
        ↓
PoliticaSegurancaDiagnosticoV1
        ↓
RespostaPortaDiagnosticoV1 validada
```

O transporte limita o corpo antes da autenticação para evitar alocação
excessiva. O conteúdo permanece em bytes até a autenticação; parsing JSON e
validação semântica ocorrem somente depois dela.

## Endpoints

### `GET /health`

Liveness constante e extremamente leve. Não inspeciona a composição, não cria
cliente OpenAI, não valida credenciais e não realiza operações externas.

### `GET /ready`

Readiness local da composição. Retorna 503 antes da prontidão ou durante o
desligamento e nunca chama serviços externos.

### `POST /v1/diagnosticos/analisar`

Aceita `application/json` e exige que `X-Execution-Id` corresponda exatamente
ao `execucaoId` do corpo validado. O limite padrão do corpo é 32 KiB e pode ser
configurado na composição do servidor.

O deadline padrão da análise é 40 segundos, ligeiramente inferior ao timeout
atual de 45 segundos do cliente móvel. Deadline produz HTTP 504 com
`TEMPO_LIMITE`. Desconexão cancela o provedor e não escreve no socket
encerrado. O backend não produz HTTP 408 para cancelamento e não executa retry.

## Autenticação

`AutenticadorRequisicao` é uma abstração obrigatória. Não existe implementação
JWT nem configuração insegura padrão. O autenticador falso vive exclusivamente
em `backend/test/`.

Esta subetapa não fornece uma composição implantável. A rota é validada por
testes de integração com dependências explicitamente injetadas.

## Provedor falso e metadados internos

O provedor falso não retorna `RespostaPortaDiagnosticoV1`. Ele retorna
`ResultadoInternoProvedorDiagnostico`, que pode conter metadados internos como
`duracaoMs` e `tentativa`. Esses dados não são copiados para o contrato público.
O caso de uso calcula os metadados públicos de duração e correlação.

## Provedor OpenAI

O adaptador OpenAI usa a Responses API com Structured Outputs e um JSON Schema
estrito compatível com o conteúdo do contrato V1. A saída ainda passa pela
validação canônica e pela política determinística de segurança antes de virar
uma resposta pública.

Modelo, limite de saída e esforço de raciocínio são configuráveis. O padrão
inicial usa `gpt-5.6-luna`, esforço `low` e 8.000 tokens de saída. O limite é
intencionalmente mais confortável porque inclui tokens de raciocínio; qualquer
redução dependerá de avaliações reais de completude, latência e custo.

O SDK é criado com retries automáticos desativados. Cada execução faz no máximo
uma chamada. Cancelamento e deadline continuam sob o controle do caso de uso.
O `safety_identifier` é derivado por HMAC-SHA-256 do `sessaoId`, com segredo
fornecido pela composição, e o identificador bruto não é enviado à OpenAI.

Pergunta, contexto e dados opcionais do veículo são enviados como dados não
confiáveis. `sessaoId`, `execucaoId` e correlação não fazem parte do prompt. A
requisição usa `store: false`, e esta camada não registra prompts, respostas,
chaves ou conteúdo do usuário.

## Política de segurança inicial

A política V1 é estrutural e fail-closed. Ela verifica as invariantes dos
estados `precisa_informacao`, `triagem`, `risco` e `nao_suportado`, sem analisar
texto livre e sem corrigir silenciosamente resultados inválidos.

## Logs

O backend não registra conteúdo da pergunta, sintomas, texto falado, dados do
veículo, `sessaoId`, `execucaoId`, cabeçalhos de autenticação ou corpos HTTP.
O contrato de registro aceita somente metadados operacionais conhecidos, como
correlação gerada pelo servidor, rota, status, duração e bytes recebidos.

## Separação do aplicativo

O aplicativo Expo exclui `backend/**` de seu TypeScript, lint e descoberta de
testes. Os testes do backend usam o sufixo `*.backend.ts`, descoberto somente
pela configuração própria do Vitest. O backend não importa `app/`, components,
hooks, services, ferramentas, roteador, planejador, executor, cards ou
navegação.

## Comandos locais

Todos os comandos podem partir da raiz do repositório:

```powershell
npm.cmd ci --prefix backend --include=dev
npm.cmd run typecheck --prefix backend
npm.cmd test --prefix backend
npm.cmd run lint --prefix backend
npm.cmd run build --prefix backend
npm.cmd run smoke --prefix backend
```

O build gera `backend/dist/main.js`. O smoke test apenas confirma que o bundle
é executável e informa que o adaptador é `node:http` e não possui chamadas
externas. Ele não abre uma porta nem injeta autenticação falsa.

## Etapas posteriores

Não fazem parte da Etapa 3.1.3C:

- composição implantável do provedor OpenAI;
- autenticação JWT/JWKS;
- cálculo e controle de custos ou tokens;
- observabilidade específica do provedor;
- implantação no Render;
- integração com o aplicativo;
- ferramenta, roteamento ou interface de diagnóstico.
