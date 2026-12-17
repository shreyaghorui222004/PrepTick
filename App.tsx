import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PrepTickProvider } from './src/context/PrepTickContext';
import { RootNavigator } from './src/navigation/RootNavigator';

export default function App() {
  return (
    <SafeAreaProvider>
      <PrepTickProvider>
        <StatusBar style="light" />
        <RootNavigator />
      </PrepTickProvider>
    </SafeAreaProvider>
  );
}
