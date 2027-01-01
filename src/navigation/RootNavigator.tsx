import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { usePrepTick } from '../context/PrepTickContext';
import { TasksHubScreen } from '../screens/TasksHubScreen';
import { MockReviseScreen } from '../screens/MockReviseScreen';
import { PlacementScreen } from '../screens/PlacementScreen';
import { CareersScreen } from '../screens/CareersScreen';
import { ToolsScreen } from '../screens/ToolsScreen';
import { AuthScreen } from '../screens/AuthScreen';
import { theme } from '../theme/tokens';

export type RootTabParamList = {
  Tasks:
    | { initialSection?: 'today' | 'habits'; nonce?: number }
    | undefined;
  Revise:
    | {
        initialSegment?: 'aptitude' | 'dsa_sheet' | 'tcs_questions' | 'resume';
        focusItemId?: string;
        nonce?: number;
      }
    | undefined;
  Prep:
    | {
        initialSegment?: 'sql' | 'llm' | 'finance';
        focusItemId?: string;
        nonce?: number;
      }
    | undefined;
  Careers: undefined;
  Tools: undefined;
};

const Tab = createBottomTabNavigator<RootTabParamList>();

const PrepTickNavTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: theme.colors.primary,
    background: theme.colors.background,
    card: theme.colors.surface,
    text: theme.colors.textPrimary,
    border: theme.colors.border,
    notification: theme.colors.primary,
  },
};

export const RootNavigator: React.FC = () => {
  const { isReady, accentColor, authUser } = usePrepTick();
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 8);

  if (!isReady) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator size="large" color={theme.colors.primaryText} />
        <Text style={styles.splashText}>Loading PrepTick...</Text>
      </View>
    );
  }

  if (!authUser) {
    return <AuthScreen />;
  }

  return (
    <NavigationContainer theme={PrepTickNavTheme}>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarActiveTintColor: accentColor,
          tabBarInactiveTintColor: theme.colors.textMuted,
          tabBarStyle: {
            backgroundColor: theme.colors.surface,
            borderTopColor: theme.colors.border,
            height: 58 + bottomPad,
            paddingBottom: bottomPad,
            paddingTop: 6,
          },
          tabBarLabelStyle: {
            fontSize: 11.5,
            fontWeight: '600',
          },
          tabBarIcon: ({ color, size, focused }) => {
            let iconName: keyof typeof Ionicons.glyphMap = 'home-outline';
            if (route.name === 'Tasks') {
              iconName = focused ? 'home' : 'home-outline';
            } else if (route.name === 'Revise') {
              iconName = focused ? 'school' : 'school-outline';
            } else if (route.name === 'Prep') {
              iconName = focused ? 'code-slash' : 'code-slash-outline';
            } else if (route.name === 'Careers') {
              iconName = focused ? 'briefcase' : 'briefcase-outline';
            } else if (route.name === 'Tools') {
              iconName = focused ? 'compass' : 'compass-outline';
            }
            return <Ionicons name={iconName} size={size} color={color} />;
          },
        })}
      >
        <Tab.Screen
          name="Tasks"
          component={TasksHubScreen}
          options={{ tabBarLabel: 'Home' }}
        />
        <Tab.Screen
          name="Revise"
          component={MockReviseScreen}
          options={{
            tabBarLabel: ({ color }) => (
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={{ fontSize: 10.5, fontWeight: '600', color }}
              >
                Placement Prep
              </Text>
            ),
          }}
        />
        <Tab.Screen name="Prep" component={PlacementScreen} />
        <Tab.Screen name="Careers" component={CareersScreen} />
        <Tab.Screen name="Tools" component={ToolsScreen} />
      </Tab.Navigator>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.background,
    gap: 12,
  },
  splashText: {
    fontSize: 15,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
});
