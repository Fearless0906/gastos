import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ScalePress } from '@/components/motion';
import { formatMonthLabel, manilaToday } from '@/lib/manila';
import { useGastos } from '@/theme/use-gastos';
import { useThemePreference } from '@/theme/theme-provider';

export function AppearancePill() {
  const { colors } = useGastos();
  const { resolved, setPreference } = useThemePreference();
  const label = resolved === 'dark' ? 'Dark' : 'Normal';

  return (
    <ScalePress
      onPress={() => setPreference(resolved === 'dark' ? 'light' : 'dark')}
      style={{
        backgroundColor: colors.card,
        borderRadius: 999,
        paddingHorizontal: 12,
        paddingVertical: 8,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
      }}>
      <Text style={{ color: colors.ink, fontWeight: '600', fontSize: 13 }}>{label}</Text>
      <Text style={{ color: colors.muted, fontSize: 11 }}>▾</Text>
    </ScalePress>
  );
}

export function AppHeader({
  title,
  subtitle,
  showBrand = true,
}: {
  title?: string;
  subtitle?: string;
  showBrand?: boolean;
}) {
  const { colors } = useGastos();
  const month = formatMonthLabel(manilaToday());

  return (
    <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {showBrand ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: colors.black,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Icon name="savings" color={colors.card} size={16} />
            </View>
            <View>
              <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>Gastos</Text>
              <Text style={{ color: colors.muted, fontSize: 12 }}>{subtitle ?? month}</Text>
            </View>
          </View>
        ) : (
          <Text style={{ color: colors.ink, fontSize: 28, fontWeight: '800', flex: 1 }}>
            {title}
          </Text>
        )}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <AppearancePill />
          <ScalePress
            onPress={() => router.push('/bills')}
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: colors.card,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Icon name="bell" color={colors.ink} size={18} />
          </ScalePress>
          <ScalePress
            onPress={() => router.push('/settings')}
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: colors.card,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Icon name="settings" color={colors.ink} size={18} />
          </ScalePress>
        </View>
      </View>
      {showBrand && title ? (
        <Text style={{ color: colors.ink, fontSize: 28, fontWeight: '800', marginTop: 16 }}>
          {title}
        </Text>
      ) : null}
    </View>
  );
}

export function NestedHeader({ title }: { title: string }) {
  const { colors } = useGastos();
  return (
    <View
      style={{
        paddingHorizontal: 16,
        paddingTop: 8,
        paddingBottom: 8,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}>
      <ScalePress
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        style={{
          width: 36,
          height: 36,
          borderRadius: 18,
          backgroundColor: colors.card,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Icon name="back" color={colors.ink} size={18} />
      </ScalePress>
      <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>{title}</Text>
      <AppearancePill />
    </View>
  );
}
