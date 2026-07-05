import { View, Text, FlatList } from 'react-native';

export default function NotificationsHistoryScreen() {
  const mockHistory = [
    { id: '1', item_name: 'Milk', store_name: 'FoodMart', fired_at: new Date().toISOString(), action: 'bought' },
    { id: '2', item_name: 'Shampoo', store_name: 'City Pharmacy', fired_at: new Date(Date.now() - 3600000).toISOString(), action: 'snoozed' },
  ];

  return (
    <View className="flex-1 bg-background pt-4 px-4">
      <FlatList
        data={mockHistory}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View className="bg-surface p-4 rounded-xl mb-3 flex-row items-center justify-between">
            <View>
              <Text className="text-text font-semibold text-base">{item.item_name} @ {item.store_name}</Text>
              <Text className="text-textMuted text-xs mt-1">
                {new Date(item.fired_at).toLocaleString()}
              </Text>
            </View>
            <View className={`px-2 py-1 rounded-md ${item.action === 'bought' ? 'bg-primary/20' : 'bg-accent/20'}`}>
               <Text className={item.action === 'bought' ? 'text-primary uppercase text-xs font-bold' : 'text-accent uppercase text-xs font-bold'}>
                 {item.action}
               </Text>
            </View>
          </View>
        )}
      />
    </View>
  );
}
