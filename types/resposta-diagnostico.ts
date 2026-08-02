import type {
  ErroDiagnosticoV1,
  EstadoDiagnosticoV1,
  ResultadoDiagnosticoV1,
} from '../contracts/diagnostico/v1';

type RespostaDiagnosticoBase = Readonly<{
  tipo: 'diagnostico';
  texto: string;
  textoFalado: string;
  erro: boolean;
}>;

export type RespostaDiagnostico =
  | (RespostaDiagnosticoBase &
      Readonly<{
        erro: false;
        estado: EstadoDiagnosticoV1;
        resultado: ResultadoDiagnosticoV1;
      }>)
  | (RespostaDiagnosticoBase &
      Readonly<{
        erro: true;
        falha: ErroDiagnosticoV1;
      }>);
