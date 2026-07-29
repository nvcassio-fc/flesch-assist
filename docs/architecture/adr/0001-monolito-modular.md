# ADR 0001 — Monólito modular no backend

- Status: aprovado
- Data: 2026-07-27

## Contexto

O Assistente Pessoal deverá crescer para agenda, voz, IA, memória, pesquisa
técnica, diagnóstico e integrações corporativas. O projeto precisa de limites
claros entre essas áreas, mas ainda não possui volume ou equipe que justifique a
complexidade operacional de microsserviços.

## Decisão

O backend será inicialmente um monólito modular. Cada módulo terá domínio,
casos de uso, portas, adaptadores e uma API pública interna bem definidos.
Dependências diretas com banco de dados e fornecedores externos ficarão na
infraestrutura.

Comunicação assíncrona usará eventos de domínio e uma fila persistente. Um
módulo somente será extraído para serviço independente quando métricas de
escala, disponibilidade, segurança ou autonomia justificarem.

## Consequências

- Implantação, testes e observabilidade começam mais simples.
- Limites modulares precisam ser fiscalizados por estrutura, lint e revisão.
- A solução permanece preparada para extração seletiva de serviços.
- Não serão criados microsserviços apenas por antecipação.
