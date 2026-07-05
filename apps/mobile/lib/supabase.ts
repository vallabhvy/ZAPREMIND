import * as SecureStore from "expo-secure-store";
import { createClient } from "@supabase/supabase-js";
import "react-native-url-polyfill/auto";

// Use a custom secure storage adapter for Supabase session persistence on mobile
const ExpoSecureStoreAdapter = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn("Supabase URL or Anon Key missing from environment.");
}

export const supabase = createClient(
  supabaseUrl || "https://jdfuhpezicrfplspxcwy.supabase.co",
  supabaseAnonKey ||
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpkZnVocGV6aWNyZnBsc3B4Y3d5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI5NDg5NTksImV4cCI6MjA4ODUyNDk1OX0.NntN0SrQVO2j_vhzMh3VSFv1Y8-IUd3GzfUFjrOS6qw",
  {
    auth: {
      storage: ExpoSecureStoreAdapter,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);
