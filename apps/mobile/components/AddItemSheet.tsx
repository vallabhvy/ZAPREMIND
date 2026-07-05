import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Modal,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { useState, useEffect } from "react";
import * as Location from "expo-location";
import { useShoppingStore } from "../store/useShoppingStore";
import { api } from "../lib/api";

const Icon = ({
  name,
  color = "#F8FAFC",
}: {
  name: string;
  color?: string;
}) => <Text style={{ color }}>{name.charAt(0).toUpperCase()}</Text>;

export function AddItemSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const [itemName, setItemName] = useState("");
  const [nearbyStores, setNearbyStores] = useState<any[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState<string | undefined>();
  const [isLoadingStores, setIsLoadingStores] = useState(false);
  const [isAddingCustomStore, setIsAddingCustomStore] = useState(false);
  const [customStoreName, setCustomStoreName] = useState("");
  
  const addItem = useShoppingStore((state) => state.addItem);

  useEffect(() => {
    if (visible) {
      loadNearbyStores();
    } else {
      // Reset state on close
      setItemName("");
      setSelectedStoreId(undefined);
      setIsAddingCustomStore(false);
      setCustomStoreName("");
    }
  }, [visible]);

  const loadNearbyStores = async () => {
    setIsLoadingStores(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      
      const loc = await Location.getCurrentPositionAsync({});
      const stores = await api.getNearbyStores(loc.coords.latitude, loc.coords.longitude, 1000);
      setNearbyStores(stores);
    } catch (err) {
      console.error("Failed to load stores for sheet:", err);
    } finally {
      setIsLoadingStores(false);
    }
  };

  const handleAddCustomStore = async () => {
    if (!customStoreName.trim()) return;
    try {
      const loc = await Location.getCurrentPositionAsync({});
      const newStore = await api.createCustomStore({
        name: customStoreName,
        lat: loc.coords.latitude,
        lng: loc.coords.longitude,
      });
      setNearbyStores([newStore, ...nearbyStores]);
      setSelectedStoreId(newStore.id);
      setIsAddingCustomStore(false);
      setCustomStoreName("");
    } catch (err) {
      console.error("Failed to create store from sheet:", err);
    }
  };

  const handleAdd = async () => {
    if (!itemName.trim()) return;
    await addItem({ 
      name: itemName.trim(),
      preferred_store_id: selectedStoreId 
    });
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1 justify-end"
      >
        <TouchableOpacity
          className="absolute inset-0 bg-black/50"
          activeOpacity={1}
          onPress={onClose}
        />

        <View className="bg-surface rounded-t-3xl p-6 pb-12">
          <View className="flex-row justify-between items-center mb-6">
            <Text className="text-text font-bold text-xl">Add to List</Text>
            <TouchableOpacity
              onPress={onClose}
              className="bg-border p-1 rounded-full"
            >
              <Icon name="x" />
            </TouchableOpacity>
          </View>

          {/* Item Input */}
          <View className="flex-row items-center bg-background rounded-xl px-4 py-1 border border-border mb-6">
            <TextInput
              className="flex-1 text-text text-lg py-3"
              placeholder="What do you need?"
              placeholderTextColor="#94A3B8"
              value={itemName}
              onChangeText={setItemName}
              autoFocus
            />
            {itemName.trim().length > 0 && (
              <TouchableOpacity
                className="bg-primary px-4 py-2 rounded-lg ml-2"
                onPress={handleAdd}
              >
                <Text className="text-white font-bold">Add ⚡</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Location Selection */}
          <Text className="text-textMuted text-xs font-bold uppercase tracking-widest mb-3">
            Remind me at:
          </Text>
          
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row mb-6">
            <TouchableOpacity 
              onPress={() => setSelectedStoreId(undefined)}
              className={`mr-3 px-4 py-2 rounded-full border ${!selectedStoreId ? 'bg-primary border-primary' : 'bg-background border-border'}`}
            >
              <Text className={`${!selectedStoreId ? 'text-white' : 'text-textMuted'} font-medium`}>Anywhere</Text>
            </TouchableOpacity>

            {nearbyStores.map((store) => (
              <TouchableOpacity
                key={store.id}
                onPress={() => setSelectedStoreId(store.id)}
                className={`mr-3 px-4 py-2 rounded-full border ${selectedStoreId === store.id ? 'bg-primary border-primary' : 'bg-background border-border'}`}
              >
                <Text className={`${selectedStoreId === store.id ? 'text-white' : 'text-textMuted'} font-medium`}>
                  {store.owner_id ? '🏠 ' : '📍 '}{store.name}
                </Text>
              </TouchableOpacity>
            ))}

            {isLoadingStores && (
              <View className="px-4 py-2">
                <ActivityIndicator size="small" color="#6366F1" />
              </View>
            )}

            {!isAddingCustomStore ? (
              <TouchableOpacity 
                onPress={() => setIsAddingCustomStore(true)}
                className="px-4 py-2 rounded-full border border-dashed border-border flex-row items-center"
              >
                <Text className="text-primary font-bold">+ New Location</Text>
              </TouchableOpacity>
            ) : (
              <View className="flex-row items-center bg-background border border-primary rounded-full px-2 ml-2">
                <TextInput
                  className="px-2 py-1 text-text text-sm min-w-[120px]"
                  placeholder="Store Name..."
                  placeholderTextColor="#94A3B8"
                  autoFocus
                  value={customStoreName}
                  onChangeText={setCustomStoreName}
                />
                <TouchableOpacity onPress={handleAddCustomStore} className="bg-primary p-2 rounded-full ml-1">
                  <Text className="text-white font-bold">✓</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setIsAddingCustomStore(false)} className="p-2">
                  <Text className="text-textMuted">✕</Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>

          <View className="flex-row items-center">
            <Icon name="mic" color="#F59E0B" />
            <Text className="text-textMuted text-xs ml-2">
              ZapRemind will alert you as soon as you enter the selected store.
            </Text>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
