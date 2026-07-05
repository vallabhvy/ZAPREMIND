import { View, Text, Switch, TouchableOpacity } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useState } from 'react';

export default function ProfileScreen() {
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);

  return (
    <View className="flex-1 bg-background pt-6 px-4">
      {/* Settings Group */}
      <View className="bg-surface rounded-xl overflow-hidden mb-6">
        <View className="p-4 border-b border-border flex-row justify-between items-center">
          <Text className="text-text font-semibold text-base">Enable Notifications</Text>
          <Switch
            value={notificationsEnabled}
            onValueChange={setNotificationsEnabled}
            trackColor={{ false: '#334155', true: '#10B981' }}
            thumbColor={'#F8FAFC'}
          />
        </View>

        <TouchableOpacity className="p-4 border-b border-border">
          <Text className="text-text font-semibold text-base">Notification History</Text>
          <Text className="text-textMuted text-sm mt-1">See recent alerts</Text>
        </TouchableOpacity>

        <View className="p-4">
          <Text className="text-text font-semibold text-base">Alert Radius</Text>
          <Text className="text-textMuted text-sm mt-1">300 meters</Text>
          {/* Slider would go here */}
        </View>
      </View>

      {/* Account actions */}
      <TouchableOpacity
        className="w-full bg-border py-4 rounded-xl items-center"
        onPress={() => supabase.auth.signOut()}
      >
        <Text className="text-text font-semibold text-lg">Sign Out</Text>
      </TouchableOpacity>
    </View>
  );
}
