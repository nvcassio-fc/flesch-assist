# Contrato de diagnóstico V1

## Objetivo

O contrato V1 define a fronteira neutra entre o aplicativo e o futuro backend
de diagnóstico automotivo. Ele não define transporte HTTP, provedor de IA,
interface visual ou registro da ferramenta.

Aplicativo e backend podem permanecer no mesmo controle de versão, mas nenhum
deve importar a implementação do outro. Ambos dependem somente dos contratos
em `contracts/diagnostico/v1`.

## Solicitação

`SolicitacaoDiagnosticoV1` contém:

- versão literal `1.0`;
- `sessaoId` e `execucaoId` para correlação;
- pergunta em linguagem natural;
- idioma, instante e origem selecionados do `ContextoGlobal`;
- identificação opcional do veículo.

O `ContextoGlobal` completo não atravessa a fronteira. A estratégia usada para
criá-lo e transformá-lo permanece encapsulada no aplicativo.

## Resultado

`ResultadoDiagnosticoV1` contém obrigatoriamente:

- `estado`;
- resumo;
- sintomas normalizados;
- hipóteses probabilísticas;
- perguntas complementares;
- verificações seguras;
- alertas;
- texto falado.

O texto falado é explícito e não possui fallback automático para o conteúdo
visual.

### Estados

| Estado | Invariante |
| --- | --- |
| `precisa_informacao` | Exige ao menos uma pergunta complementar |
| `triagem` | Exige ao menos uma hipótese e não aceita alerta crítico |
| `risco` | Exige alerta crítico com `interromperUsoVeiculo: true` |
| `nao_suportado` | Exige hipóteses e verificações seguras vazias |

Qualquer alerta crítico exige `estado: 'risco'`.

### Confiança

Hipóteses aceitam apenas:

- `baixo`;
- `medio`.

Esses níveis organizam a comunicação e não representam certeza, probabilidade
científica ou diagnóstico definitivo. A V1 não aceita confiança alta.

## Metadados e evolução

`MetadadosDiagnosticoV1` possui campos conhecidos para correlação, geração,
duração e versão da política de segurança. Somente `extensoes` aceita chaves
livres, e seus valores precisam ser JSON válidos.

Consumidores devem ignorar extensões desconhecidas. Campos obrigatórios não
podem ser removidos ou ter sua semântica alterada dentro da V1. Mudanças
incompatíveis exigem uma nova versão do contrato.

## Sucesso e erro

`PortaDiagnostico.analisar()` resolve sempre uma união discriminada:

- `sucesso: true` contém `ResultadoDiagnosticoV1`;
- `sucesso: false` contém `ErroDiagnosticoV1`.

Requisição inválida, indisponibilidade, timeout, limite, resposta externa
inválida, cancelamento e erro operacional atravessam a porta como falhas
tipadas. Rejeições ficam reservadas a defeitos de programação ou violações
internas inesperadas.

O erro público não pode incluir prompt, resposta bruta do provedor, cabeçalhos,
credenciais ou stack trace.

## Imutabilidade

Os contratos usam `Readonly` e listas somente leitura para impedir mutações em
tempo de compilação. A V1 não impõe congelamento em runtime. Adicionar
`Object.freeze()` exigirá uma necessidade arquitetural independente e uma
decisão explícita.

## Limitação do MVP

O plano de execução com uma única ferramenta é uma limitação temporária do MVP,
não uma limitação destes contratos nem da arquitetura. A solicitação conserva
identificadores de sessão e execução para permitir futura coordenação por
planejador e orquestrador.

## Fora deste contrato

- cliente HTTP;
- endpoint definitivo;
- SDK ou tipos da OpenAI;
- autenticação definitiva;
- `FerramentaDiagnostico`;
- registro e roteamento;
- cards;
- persistência;
- comportamento visível.
