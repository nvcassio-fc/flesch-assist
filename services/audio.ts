import { AudioPlayer, createAudioPlayer } from 'expo-audio';

let player: AudioPlayer | null = null;

export async function tocarAudio(url: string) {
  try {
    player = createAudioPlayer({ uri: url });

    player.play();
  } catch (error) {
    console.log('Erro ao tocar áudio:', error);
  }
}