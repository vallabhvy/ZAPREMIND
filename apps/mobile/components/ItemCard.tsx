import { View, Text, TouchableOpacity } from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';
import { useShoppingStore, Item } from '../store/useShoppingStore';

// Note: Reanimated + GestureHandler usually power this, keeping it simple for scaffolding
export function ItemCard({ item }: { item: Item }) {
  const toggleItemStatus = useShoppingStore((state) => state.toggleItemStatus);
  const deleteItem = useShoppingStore((state) => state.deleteItem);

  const renderRightActions = () => (
    <View className="bg-primary justify-center items-end px-6 my-1 rounded-xl w-32 ml-[-40px]">
      <Text className="text-white font-bold text-right ml-4">Mark Bought</Text>
    </View>
  );

  const renderLeftActions = () => (
    <View className="bg-red-500 justify-center items-start px-6 my-1 rounded-xl w-32 mr-[-40px]">
      <Text className="text-white font-bold">Delete</Text>
    </View>
  );

  return (
    <Swipeable
      renderRightActions={renderRightActions}
      renderLeftActions={renderLeftActions}
      onSwipeableRightOpen={() => toggleItemStatus(item.id, 'bought')}
      onSwipeableLeftOpen={() => deleteItem(item.id)}
    >
      <TouchableOpacity 
        className={`bg-surface p-4 rounded-xl my-1 flex-row items-center justify-between shadow-sm border border-border ${
          item.status === 'bought' ? 'opacity-50' : ''
        }`}
        activeOpacity={0.8}
      >
        <View className="flex-1 pr-4">
          <Text className={`text-lg font-semibold ${item.status === 'bought' ? 'text-textMuted line-through' : 'text-text'}`}>
            {item.name}
          </Text>
          <View className="flex-row items-center mt-1">
            <View className={`px-2 py-0.5 rounded-md self-start ${item.status === 'snoozed' ? 'bg-accent/20' : 'bg-border'}`}>
              <Text className={`text-xs capitalize ${item.status === 'snoozed' ? 'text-accent' : 'text-textMuted'}`}>
                {item.category || 'Uncategorized'}
              </Text>
            </View>
            {item.status === 'snoozed' && (
               <Text className="text-accent text-xs ml-2 text-bold flex-row items-center">⏰ Snoozed</Text>
            )}
          </View>
        </View>

        {/* Checkbox circle */}
        <TouchableOpacity
          className={`w-8 h-8 rounded-full border-2 items-center justify-center ${
            item.status === 'bought' 
              ? 'bg-primary border-primary' 
              : 'border-textMuted'
          }`}
          onPress={() => toggleItemStatus(item.id, item.status === 'bought' ? 'active' : 'bought')}
        >
          {item.status === 'bought' && <Text className="text-white font-bold">✓</Text>}
        </TouchableOpacity>
      </TouchableOpacity>
    </Swipeable>
  );
}
