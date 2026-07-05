import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { supabase } from '../../lib/supabase';

export default function AuthScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [dbStatus, setDbStatus] = useState<'testing' | 'connected' | 'failed'>('testing');

  React.useEffect(() => {
    async function testConnection() {
      try {
        console.log('🔍 Testing Supabase connection...');
        console.log('URL:', process.env.EXPO_PUBLIC_SUPABASE_URL ? 'Loaded ✅' : 'Missing ❌');
        
        // Simple ping to Supabase health check or just a low-cost query
        const { error } = await supabase.from('users').select('id').limit(1);
        
        if (error && error.code !== 'PGRST116') { // PGRST116 is just 'no rows' which is fine
          console.error('❌ Supabase test failed:', error.message);
          setDbStatus('failed');
        } else {
          console.log('✅ Supabase connected!');
          setDbStatus('connected');
        }
      } catch (err) {
        console.error('❌ Network error testing Supabase:', err);
        setDbStatus('failed');
      }
    }
    testConnection();
  }, []);

  async function signInWithEmail() {
    if (!email || !password) {
      Alert.alert('Error', 'Please enter both email and password');
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) Alert.alert('Error', error.message);
    setLoading(false);
  }

  async function signUpWithEmail() {
    if (!email || !password) {
      Alert.alert('Error', 'Please enter both email and password');
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.signUp({ email, password });
    if (error) Alert.alert('Error', error.message);
    else Alert.alert('Success', 'Check your inbox to verify your email!');
    setLoading(false);
  }

  return (
    <View className="flex-1 bg-background justify-center px-6">
      <View className="mb-10 items-center">
        <Text className="text-primary text-4xl font-bold mb-2">ZapRemind</Text>
        <Text className="text-textMuted text-base text-center">Your location-aware shopping list</Text>
        
        <View className="flex-row items-center mt-4 bg-surface px-4 py-2 rounded-full border border-border">
          <View className={`w-2 h-2 rounded-full mr-2 ${
            dbStatus === 'connected' ? 'bg-emerald-500' : 
            dbStatus === 'failed' ? 'bg-red-500' : 'bg-amber-500'
          }`} />
          <Text className="text-textMuted text-xs">
            {dbStatus === 'connected' ? 'Supabase Connected' : 
             dbStatus === 'failed' ? 'Connection Failed (Check .env)' : 'Connecting to Database...'}
          </Text>
        </View>
      </View>

      <View className="bg-surface p-6 rounded-2xl shadow-lg border border-border">
        <Text className="text-text font-semibold text-lg mb-4">Sign In</Text>

        <TextInput
          className="bg-background text-text border border-border rounded-xl p-4 mb-4"
          placeholder="Email"
          placeholderTextColor="#94A3B8"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />

        <TextInput
          className="bg-background text-text border border-border rounded-xl p-4 mb-6"
          placeholder="Password"
          placeholderTextColor="#94A3B8"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />

        {loading ? (
          <ActivityIndicator size="large" color="#10B981" className="py-2" />
        ) : (
          <View className="flex-col gap-3">
            <TouchableOpacity
              className="bg-primary py-4 rounded-xl items-center"
              onPress={signInWithEmail}
            >
              <Text className="text-white font-bold text-lg">Sign In</Text>
            </TouchableOpacity>

            <TouchableOpacity
              className="bg-border py-4 rounded-xl items-center"
              onPress={signUpWithEmail}
            >
              <Text className="text-text font-bold text-lg">Create Account</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
}
