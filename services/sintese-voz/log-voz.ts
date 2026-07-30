type EventoLogVoz =
  | 'vozes disponíveis'
  | 'voz selecionada'
  | 'síntese iniciada'
  | 'conclusão natural'
  | 'interrupção'
  | 'erro'
  | 'callback antigo ignorado';

export function registrarLogVoz(
  evento: EventoLogVoz,
  metadados?: Record<string, unknown>
) {
  if (typeof __DEV__ === 'undefined' || !__DEV__) {
    return;
  }

  if (metadados) {
    console.log(`[Voz] ${evento}`, metadados);
    return;
  }

  console.log(`[Voz] ${evento}`);
}
