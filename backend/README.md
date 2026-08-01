# Fundação do backend

## Escopo

Esta pasta contém a fundação isolada do backend do Flesch Assist criada na
Etapa 3.1.3A. Ela ainda não contém servidor HTTP, rota de diagnóstico, caso de
uso, provedor, autenticação, OpenAI, segurança, custos ou observabilidade de
diagnóstico.

O ponto de entrada atual existe somente para validar que o bundle é executável
e que os contratos canônicos são incorporados corretamente.

## Contratos compartilhados

A única fonte dos contratos de diagnóstico V1 permanece em:

```text
contracts/diagnostico/v1/index.ts
```

O backend importa essa fronteira pelo alias:

```text
@flesch/contracts/diagnostico/v1
```

O alias é resolvido diretamente para a fonte canônica pelo TypeScript, Vitest e
tsup. Não existe cópia dos contratos dentro de `backend/`.

O backend não pode importar implementações do aplicativo. Em particular, não
deve depender de `app/`, `components/`, `hooks/`, `services/`, ferramentas,
roteador, planejador, executor, cards ou navegação.

## Separação do aplicativo

O aplicativo Expo exclui `backend/**` de seu TypeScript, lint e descoberta de
testes. Os testes do backend usam o sufixo `*.backend.ts`, descoberto somente
pela configuração própria do Vitest. O backend possui configurações e
dependências Node próprias. Assim, dependências futuras do servidor não entram
no bundle nem no ambiente de tipos do aplicativo.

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

O build gera `backend/dist/main.js`. As opções do tsup ficam explícitas no
script `build`, sem depender de um carregador dinâmico de configuração. O tsup
acompanha o alias até a fonte
canônica e incorpora os módulos importados no bundle, que não depende dos
fontes do aplicativo em runtime.

## Estratégia futura para o Render

O contexto do build deverá continuar sendo a raiz do repositório, pois ela
contém tanto `backend/` quanto `contracts/`.

Configuração planejada:

```text
Root Directory: vazio
Build Command:
npm ci --prefix backend --include=dev && npm run build --prefix backend

Start Command futuro:
npm start --prefix backend
```

O comando de início e a implantação não fazem parte da Etapa 3.1.3A. Nenhum
serviço deve ser criado no Render nesta subetapa.
