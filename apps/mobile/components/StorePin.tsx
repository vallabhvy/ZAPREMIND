import { View, Text } from 'react-native';
import { Marker, Callout } from 'react-native-maps';

interface Store {
  id: string;
  name: string;
  lat: number;
  lng: number;
  matchCount?: number;
}

export function StorePin({ store }: { store: Store }) {
  // Pin color depends on whether there's a match
  const pinColor = store.matchCount && store.matchCount > 0 ? '#10B981' : '#94A3B8';

  return (
    <Marker
      coordinate={{ latitude: store.lat, longitude: store.lng }}
      pinColor={pinColor}
    >
      <Callout tooltip>
        <View className="bg-surface p-3 rounded-xl border border-border min-w-[120px] shadow-lg mb-2">
          <Text className="text-text font-bold text-center">{store.name}</Text>
          {store.matchCount && store.matchCount > 0 ? (
            <Text className="text-primary text-xs text-center mt-1 font-semibold border-t border-border pt-1">
              {store.matchCount} matched items
            </Text>
          ) : (
            <Text className="text-textMuted text-xs text-center mt-1">
              No matching items
            </Text>
          )}
        </View>
      </Callout>
    </Marker>
  );
}
