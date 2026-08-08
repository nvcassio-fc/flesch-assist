import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { IdentidadeUsuarioProvider } from '@/contexts/identidade-usuario-context';
import { PortaoIdentidade } from '@/components/identidade/PortaoIdentidade';
import { ProvedorConversa } from '@/contexts/conversa-context';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <IdentidadeUsuarioProvider>
      <PortaoIdentidade>
        <ProvedorConversa>
          <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
            <Stack>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
            </Stack>
            <StatusBar style="auto" />
          </ThemeProvider>
        </ProvedorConversa>
      </PortaoIdentidade>
    </IdentidadeUsuarioProvider>
  );
}
