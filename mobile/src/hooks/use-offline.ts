import { useNetworkState } from 'expo-network';

export function useOffline(): boolean {
  const state = useNetworkState();
  if (state.isConnected === false) {
    return true;
  }
  if (state.isInternetReachable === false) {
    return true;
  }
  return false;
}
