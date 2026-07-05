import React from 'react';
import { View, Text, TouchableOpacity, Modal, SafeAreaView } from 'react-native';
import { useGeofencing } from '../hooks/useGeofencing';

export function LocationPermissionGate({ children }: { children: React.ReactNode }) {
  const { hasPermission, requestPermissions, startLocationSyncTask } = useGeofencing();

  const handleEnable = async () => {
    const granted = await requestPermissions();
    if (granted) {
      // Start tracking immediately
      await startLocationSyncTask();
    }
  };

  if (hasPermission) {
    return <>{children}</>;
  }

  return (
    <Modal visible={!hasPermission} animationType="fade" transparent={false}>
      <SafeAreaView className="flex-1 bg-background">
        <View className="flex-1 px-8 justify-center items-center">
          <View className="w-24 h-24 bg-primary/20 rounded-full items-center justify-center mb-8">
            <Text className="text-5xl">📍</Text>
          </View>
          
          <Text className="text-text font-bold text-3xl text-center mb-4">
            Enable Smart Reminders
          </Text>
          
          <Text className="text-textMuted text-lg text-center mb-10 leading-6">
            ZapRemind needs your location to notify you when you're passing a store that has items on your shopping list.
          </Text>

          <View className="w-full space-y-4">
            <TouchableOpacity 
              className="bg-primary py-4 rounded-xl shadow-lg items-center"
              onPress={handleEnable}
            >
              <Text className="text-white font-bold text-lg">Enable Location ⚡</Text>
            </TouchableOpacity>
            
            <View className="mt-6 bg-surface p-4 rounded-xl border border-border">
              <Text className="text-textMuted text-sm text-center">
                <Text className="font-bold text-primary">Pro Tip: </Text>
                Select <Text className="font-bold">"Allow While Using App"</Text> first, then enable <Text className="font-bold">"Always Allow"</Text> for background reminders.
              </Text>
            </View>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}
