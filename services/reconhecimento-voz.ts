import {
  ExpoSpeechRecognitionErrorEvent,
  ExpoSpeechRecognitionModule,
  ExpoSpeechRecognitionResultEvent,
} from 'expo-speech-recognition';

type ManipuladoresReconhecimento = {
  aoIniciar: () => void;
  aoResultado: (evento: ExpoSpeechRecognitionResultEvent) => void;
  aoAusenciaDeFala: () => void;
  aoErro: (evento: ExpoSpeechRecognitionErrorEvent) => void;
  aoEncerrar: () => void;
};

export function solicitarPermissaoDeVoz() {
  return ExpoSpeechRecognitionModule.requestPermissionsAsync();
}

export function consultarPermissaoDeVoz() {
  return ExpoSpeechRecognitionModule.getPermissionsAsync();
}

export function reconhecimentoDeVozDisponivel() {
  return ExpoSpeechRecognitionModule.isRecognitionAvailable();
}

export function iniciarReconhecimentoDeVoz() {
  ExpoSpeechRecognitionModule.start({
    lang: 'pt-BR',
    interimResults: true,
    continuous: false,
    maxAlternatives: 1,
  });
}

export function pararReconhecimentoDeVoz() {
  ExpoSpeechRecognitionModule.stop();
}

export function cancelarReconhecimentoDeVoz() {
  ExpoSpeechRecognitionModule.abort();
}

export function assinarEventosDeReconhecimento(
  manipuladores: ManipuladoresReconhecimento
) {
  const inscricoes = [
    ExpoSpeechRecognitionModule.addListener(
      'start',
      manipuladores.aoIniciar
    ),
    ExpoSpeechRecognitionModule.addListener(
      'result',
      manipuladores.aoResultado
    ),
    ExpoSpeechRecognitionModule.addListener(
      'nomatch',
      manipuladores.aoAusenciaDeFala
    ),
    ExpoSpeechRecognitionModule.addListener(
      'error',
      manipuladores.aoErro
    ),
    ExpoSpeechRecognitionModule.addListener(
      'end',
      manipuladores.aoEncerrar
    ),
  ];

  return () => {
    inscricoes.forEach((inscricao) => inscricao.remove());
  };
}
