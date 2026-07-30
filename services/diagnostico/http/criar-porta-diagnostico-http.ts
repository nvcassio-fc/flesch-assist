import type { PortaDiagnostico } from '../../../types/diagnostico/porta-diagnostico';
import type { ConfiguracaoPortaDiagnosticoHttp } from './configuracao-porta-http';
import { normalizarConfiguracaoPortaDiagnosticoHttp } from './configuracao-porta-http';
import { PortaDiagnosticoHttp } from './porta-diagnostico-http';

export function criarPortaDiagnosticoHttp(
  configuracao: ConfiguracaoPortaDiagnosticoHttp,
): PortaDiagnostico {
  return new PortaDiagnosticoHttp(
    normalizarConfiguracaoPortaDiagnosticoHttp(configuracao),
  );
}
