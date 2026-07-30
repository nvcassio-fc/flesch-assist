# Arquitetura do Flesch Assist

Esta pasta concentra as decisões e os documentos técnicos que orientam a
evolução do Flesch Assist.

## Documento principal

- `Assistente_Pessoal_Arquitetura_Tecnica.docx`: arquitetura aprovada, módulos,
  estrutura de dados, integrações e roadmap.

## Registros de decisão

- `adr/0001-monolito-modular.md`
- `adr/0002-expo-react-native.md`
- `adr/0003-postgresql-supabase.md`
- `adr/0004-integracao-checklist-fleet-por-api.md`

## Registros de validação

- `validacoes/etapa-3.1.0-poc-infraestrutura.md`: prova de conceito da
  comunicação Aplicativo → Backend → OpenAI.

## Regra de manutenção

Mudanças arquiteturais relevantes devem gerar um novo ADR. ADRs aprovados não
devem ser reescritos para ocultar decisões anteriores; quando uma decisão mudar,
um novo ADR deve substituir formalmente o anterior.
