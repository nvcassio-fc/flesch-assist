# ADR 0003 — PostgreSQL e Supabase como banco principal

- Status: aprovado
- Data: 2026-07-27

## Contexto

O sistema precisará armazenar usuários, conversas, agenda, tarefas, notas,
memórias, veículos, casos técnicos, integrações, auditoria e referências a
arquivos. A empresa já utiliza Supabase em outros projetos.

## Decisão

PostgreSQL será o banco transacional principal. Supabase será a plataforma
preferencial na fase inicial, fornecendo PostgreSQL gerenciado, autenticação,
Storage e recursos de segurança.

Arquivos binários permanecerão no Storage; o banco guardará metadados e
referências. Migrações versionadas serão a fonte de verdade do esquema.

## Consequências

- Dados relacionais e consultas técnicas poderão evoluir numa base madura.
- Row Level Security deverá ser usada como defesa adicional, não como única
  camada de autorização.
- O domínio não dependerá diretamente do SDK do Supabase.
- Uma troca futura de hospedagem PostgreSQL continuará possível.
