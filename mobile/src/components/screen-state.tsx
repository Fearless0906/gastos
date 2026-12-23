import { ActivityIndicator, Pressable, Text, View } from 'react-native';

type Props = {
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
};

export function LoadingState({ label = 'Loading' }: { label?: string }) {
  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 24,
        backgroundColor: '#D5E3F4',
      }}>
      <ActivityIndicator color="#161616" />
      <Text style={{ marginTop: 12, color: '#6F6A62', fontSize: 16 }}>{label}</Text>
    </View>
  );
}

export function MessageState({ title, message, actionLabel, onAction }: Props) {
  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 24,
        backgroundColor: '#D5E3F4',
      }}>
      <Text style={{ color: '#161616', fontSize: 20, fontWeight: '700', textAlign: 'center' }}>
        {title}
      </Text>
      <Text style={{ marginTop: 8, color: '#6F6A62', fontSize: 16, textAlign: 'center' }}>
        {message}
      </Text>
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          style={{
            marginTop: 20,
            backgroundColor: '#111111',
            borderRadius: 999,
            paddingHorizontal: 20,
            paddingVertical: 12,
          }}>
          <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function OfflineBanner({ visible }: { visible: boolean }) {
  if (!visible) {
    return null;
  }
  return (
    <View style={{ backgroundColor: '#F6E7B8', paddingHorizontal: 16, paddingVertical: 8 }}>
      <Text style={{ textAlign: 'center', color: '#161616', fontSize: 13 }}>
        Offline — changes stay on this device
      </Text>
    </View>
  );
}
