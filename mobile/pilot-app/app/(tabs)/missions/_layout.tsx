import { Stack } from 'expo-router';

export default function MissionsLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: '#0f172a' },
        headerTintColor: '#f8fafc',
        headerTitleStyle: { fontWeight: '700' },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'My Missions' }} />
      <Stack.Screen name="[id]" options={{ title: 'Mission Detail' }} />
    </Stack>
  );
}
