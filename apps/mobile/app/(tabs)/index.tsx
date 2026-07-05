import { View, Text, TouchableOpacity, FlatList, ActivityIndicator } from 'react-native';
import { useEffect, useState } from 'react';
import { useShoppingStore } from '../../store/useShoppingStore';
import { AddItemSheet } from '../../components/AddItemSheet';
import { LocationPermissionGate } from '../../components/LocationPermissionGate';
import { useGeofencing } from '../../hooks/useGeofencing';

export default function ShoppingListScreen() {
  const { items, isLoading, fetchLists } = useShoppingStore();
  const { hasPermission, isTracking, startLocationSyncTask } = useGeofencing();
  const [isAddSheetVisible, setIsAddSheetVisible] = useState(false);

  useEffect(() => {
    fetchLists();
    
    // Auto-start tracking if permissions are already set
    if (hasPermission && !isTracking) {
      startLocationSyncTask();
    }
  }, [fetchLists, hasPermission, isTracking]);

  if (isLoading && items.length === 0) {
    return (
      <View className="flex-1 bg-background justify-center items-center">
        <ActivityIndicator size="large" color="#10B981" />
      </View>
    );
  }

  return (
    <LocationPermissionGate>
      <View className="flex-1 bg-background pt-4 px-4">
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <View className="bg-surface p-4 rounded-xl mb-3 flex-row items-center justify-between shadow-sm border border-border">
              <View className="flex-1 mr-4">
                <Text className="text-text text-lg font-semibold">{item.name}</Text>
                <Text className="text-textMuted text-sm capitalize mt-1">
                  {item.category || 'Other'}
                </Text>
              </View>
              <TouchableOpacity 
                className={`w-6 h-6 rounded-full border-2 ${item.status === 'bought' ? 'bg-primary border-primary' : 'border-primary'}`}
                onPress={() => {
                  // Future: Toggle status
                }}
              />
            </View>
          )}
          ListEmptyComponent={() => (
            <View className="flex-1 justify-center items-center mt-20 px-10">
              <Text className="text-textMuted text-lg text-center font-medium">Your ZapRemind list is empty.</Text>
              <Text className="text-textMuted text-sm text-center mt-2">
                Tap the button below to add your first smart reminder! ⚡
              </Text>
            </View>
          )}
        />

        {/* Floating Action Button */}
        <TouchableOpacity
          className="absolute bottom-6 right-6 w-14 h-14 bg-primary rounded-full justify-center items-center shadow-lg"
          onPress={() => setIsAddSheetVisible(true)}
        >
          <Text className="text-white text-3xl font-bold mb-1">+</Text>
        </TouchableOpacity>

        <AddItemSheet 
          visible={isAddSheetVisible} 
          onClose={() => setIsAddSheetVisible(false)} 
        />
      </View>
    </LocationPermissionGate>
  );
}
