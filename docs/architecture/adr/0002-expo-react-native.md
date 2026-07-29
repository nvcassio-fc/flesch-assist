# ADR 0002 — Permanência do Expo e React Native

- Status: aprovado
- Data: 2026-07-27

## Contexto

O aplicativo existente foi construído com Expo, React Native, TypeScript e Expo
Router. A base já possui navegação, síntese de voz e integração inicial com a
agenda do dispositivo.

## Decisão

O aplicativo móvel continuará usando Expo e React Native. A evolução será
incremental, preservando as funcionalidades existentes. Recursos nativos serão
adicionados por módulos Expo compatíveis ou development builds quando o Expo Go
não for suficiente.

Regras centrais, segredos e integrações sensíveis não ficarão no aplicativo;
serão disponibilizados por uma API segura.

## Consequências

- O investimento existente é preservado.
- Android, iOS e web continuam compartilhando parte significativa do código.
- Dependências nativas deverão ser verificadas contra a versão do Expo SDK.
- Não haverá reescrita para outra tecnologia sem um novo ADR aprovado.
