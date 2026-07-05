import { View, Text, TouchableOpacity, Modal, TextInput, FlatList } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { useEffect, useState, useRef } from 'react';
import * as Location from 'expo-location';
import { api } from '../../lib/api';

export default function MapScreen() {
  const [stores, setStores] = useState<any[]>([]);
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [pickedLocation, setPickedLocation] = useState<{ latitude: number, longitude: number } | null>(null);
  const [isAddModalVisible, setIsAddModalVisible] = useState(false);
  const [newStoreName, setNewStoreName] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  
  const mapRef = useRef<MapView>(null);

  const categories = ['grocery', 'pharmacy', 'personal_care', 'fashion', 'electronics', 'hardware', 'pet', 'beauty', 'household', 'other'];

  useEffect(() => {
    (async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;

      let loc = await Location.getCurrentPositionAsync({});
      setLocation(loc);
      fetchStores(loc.coords.latitude, loc.coords.longitude);
    })();
  }, []);

  const fetchStores = async (lat: number, lng: number) => {
    try {
      const data = await api.getNearbyStores(lat, lng);
      setStores(data);
    } catch (err) {
      console.error('Failed to fetch stores:', err);
    }
  };

  const handleAddStore = async () => {
    const targetLat = pickedLocation?.latitude || location?.coords.latitude;
    const targetLng = pickedLocation?.longitude || location?.coords.longitude;

    if (!targetLat || !targetLng || !newStoreName) return;

    try {
      await api.createCustomStore({
        name: newStoreName,
        lat: targetLat,
        lng: targetLng,
        item_categories: selectedCategories,
      });
      setIsAddModalVisible(false);
      setNewStoreName('');
      setPickedLocation(null);
      setSelectedCategories([]);
      fetchStores(targetLat, targetLng);
    } catch (err) {
      console.error('Failed to create store:', err);
    }
  };

  const initialRegion = location ? {
    latitude: location.coords.latitude,
    longitude: location.coords.longitude,
    latitudeDelta: 0.01,
    longitudeDelta: 0.01,
  } : {
    latitude: 37.78825,
    longitude: -122.4324,
    latitudeDelta: 0.04,
    longitudeDelta: 0.05,
  };

  return (
    <View className="flex-1 bg-background">
      <MapView
        ref={mapRef}
        className="w-full h-full"
        initialRegion={initialRegion}
        showsUserLocation
        showsMyLocationButton
        onLongPress={(e) => {
          setPickedLocation(e.nativeEvent.coordinate);
        }}
      >
        {/* Existing Stores */}
        {stores.map((store) => (
          <Marker
            key={store.id}
            coordinate={{ 
              latitude: store.location?.coordinates?.[1] || store.lat, 
              longitude: store.location?.coordinates?.[0] || store.lng 
            }}
            title={store.name}
            pinColor={store.owner_id ? "#10B981" : "#EF4444"}
          />
        ))}

        {/* Manual Selection Pin */}
        {pickedLocation && (
          <Marker
            coordinate={pickedLocation}
            title="New Store Location"
            pinColor="#F59E0B"
            draggable
            onDragEnd={(e) => setPickedLocation(e.nativeEvent.coordinate)}
          />
        )}
      </MapView>

      <View className="absolute bottom-6 left-4 right-4">
        {pickedLocation && (
          <TouchableOpacity 
            className="bg-border py-2 rounded-lg items-center mb-2"
            onPress={() => setPickedLocation(null)}
          >
            <Text className="text-textMuted text-xs">Clear Selection</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity 
          className="bg-primary py-4 rounded-xl shadow-lg items-center mb-3"
          onPress={() => setIsAddModalVisible(true)}
        >
          <Text className="text-white font-bold text-lg">
            {pickedLocation ? '📍 Add Store at Selected Pin' : '📍 Tag Current Location as Store'}
          </Text>
        </TouchableOpacity>
        
        <View className="bg-surface p-4 rounded-xl shadow-lg border border-border">
          <Text className="text-text font-semibold text-lg text-center">Nearby for ZapRemind</Text>
          <Text className="text-textMuted text-sm text-center mt-1">
            {pickedLocation 
              ? "Long-press anywhere else or drag the orange pin to move." 
              : "Long-press anywhere on the map to pick a custom spot."}
          </Text>
        </View>
      </View>

      <Modal visible={isAddModalVisible} animationType="slide" transparent>
        <View className="flex-1 justify-end bg-black/50">
          <View className="bg-surface p-6 rounded-t-3xl h-3/4">
            <View className="flex-row justify-between items-center mb-4">
              <Text className="text-text font-bold text-2xl">Add Custom Store</Text>
              <TouchableOpacity onPress={() => setIsAddModalVisible(false)} className="p-2">
                <Text className="text-textMuted text-xl">✕</Text>
              </TouchableOpacity>
            </View>
            
            <Text className="text-textMuted mb-2">Store Name</Text>
            <TextInput
              className="bg-background border border-border p-4 rounded-xl text-text mb-6"
              placeholder="e.g. My Apartment Shop"
              placeholderTextColor="#94A3B8"
              value={newStoreName}
              onChangeText={setNewStoreName}
            />

            <Text className="text-textMuted mb-2">What does it sell? (Select all)</Text>
            <View className="flex-row flex-wrap mb-8">
              {categories.map((cat) => (
                <TouchableOpacity
                  key={cat}
                  onPress={() => {
                    setSelectedCategories(prev => 
                      prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat]
                    );
                  }}
                  className={`mr-2 mb-2 px-4 py-2 rounded-full border ${
                    selectedCategories.includes(cat) 
                      ? 'bg-primary border-primary' 
                      : 'bg-background border-border'
                  }`}
                >
                  <Text className={`capitalize ${selectedCategories.includes(cat) ? 'text-white' : 'text-textMuted'}`}>
                    {cat.replace('_', ' ')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View className="flex-row space-x-4">
              <TouchableOpacity 
                className="flex-1 bg-border py-4 rounded-xl items-center"
                onPress={() => setIsAddModalVisible(false)}
              >
                <Text className="text-text font-bold text-lg">Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                className="flex-3 bg-primary py-4 rounded-xl items-center"
                onPress={handleAddStore}
              >
                <Text className="text-white font-bold text-lg">Save Store ⚡</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
