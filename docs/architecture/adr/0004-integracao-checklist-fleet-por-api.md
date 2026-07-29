# ADR 0004 — Checklist e Fleet integrados somente por API

- Status: aprovado
- Data: 2026-07-27

## Contexto

Checklist e Fleet são produtos existentes, com regras, dados e ciclos de
evolução próprios. O Assistente precisará consultar e acionar funções desses
sistemas sem criar dependência interna entre seus bancos.

## Decisão

Checklist e Fleet serão integrados por APIs versionadas e eventos/webhooks.
O Assistente nunca acessará diretamente tabelas internas desses aplicativos.

Identificadores externos serão relacionados a identificadores internos por
tabelas de integração. Operações mutáveis deverão ter idempotência, autenticação
entre serviços e auditoria.

## Consequências

- Cada produto preserva autonomia de esquema e implantação.
- Mudanças internas não quebram consumidores que respeitem o contrato.
- Será necessário manter contratos, versões, autenticação e monitoramento.
- Sincronizações deverão tratar atrasos, repetição e conflitos.
