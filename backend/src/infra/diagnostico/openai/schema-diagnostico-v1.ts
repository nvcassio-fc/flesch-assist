import type { ResponseFormatTextJSONSchemaConfig } from 'openai/resources/responses/responses';

const esquemaTexto = { type: 'string' } as const;

export const FORMATO_RESPOSTA_DIAGNOSTICO_OPENAI_V1: ResponseFormatTextJSONSchemaConfig =
  {
    type: 'json_schema',
    name: 'resultado_diagnostico_v1',
    description:
      'Triagem automotiva probabilística compatível com o contrato de diagnóstico V1.',
    strict: true,
    schema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        estado: {
          type: 'string',
          enum: [
            'precisa_informacao',
            'triagem',
            'risco',
            'nao_suportado',
          ],
        },
        resumo: esquemaTexto,
        sintomas: {
          type: 'array',
          items: esquemaTexto,
        },
        hipoteses: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: false,
            properties: {
              titulo: esquemaTexto,
              explicacao: esquemaTexto,
              nivelConfianca: {
                type: 'string',
                enum: ['baixo', 'medio'],
              },
              evidencias: {
                type: 'array',
                items: esquemaTexto,
              },
            },
            required: [
              'titulo',
              'explicacao',
              'nivelConfianca',
              'evidencias',
            ],
          },
        },
        perguntasComplementares: {
          type: 'array',
          items: esquemaTexto,
        },
        verificacoesSeguras: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: false,
            properties: {
              titulo: esquemaTexto,
              instrucoes: {
                type: 'array',
                items: esquemaTexto,
              },
              requerProfissional: { type: 'boolean' },
            },
            required: [
              'titulo',
              'instrucoes',
              'requerProfissional',
            ],
          },
        },
        alertas: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: false,
            properties: {
              severidade: {
                type: 'string',
                enum: ['informativo', 'atencao', 'critico'],
              },
              mensagem: esquemaTexto,
              interromperUsoVeiculo: { type: 'boolean' },
            },
            required: [
              'severidade',
              'mensagem',
              'interromperUsoVeiculo',
            ],
          },
        },
        textoFalado: esquemaTexto,
      },
      required: [
        'estado',
        'resumo',
        'sintomas',
        'hipoteses',
        'perguntasComplementares',
        'verificacoesSeguras',
        'alertas',
        'textoFalado',
      ],
    },
  };
