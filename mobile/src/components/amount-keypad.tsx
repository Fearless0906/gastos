import { Text, View } from 'react-native';

import { PulseOnChange, ScalePress } from '@/components/motion';
import { appendPesoKey, backspacePesoDraft, draftToCentavos, formatPhp } from '@/lib/money';
import { useGastos } from '@/theme/use-gastos';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'] as const;

type Props = {
  draft: string;
  onChange: (draft: string) => void;
  caption?: string;
  label?: string;
  showDisplay?: boolean;
  showKeys?: boolean;
};

export function AmountKeypad({
  draft,
  onChange,
  caption,
  label = 'You spend',
  showDisplay = true,
  showKeys = true,
}: Props) {
  const { colors } = useGastos();

  function press(key: (typeof KEYS)[number]) {
    if (key === '⌫') {
      onChange(backspacePesoDraft(draft));
      return;
    }
    onChange(appendPesoKey(draft, key));
  }

  return (
    <View>
      {showDisplay ? (
        <View
          style={{
            backgroundColor: colors.card,
            borderRadius: 28,
            paddingVertical: 12,
            paddingHorizontal: 16,
            alignItems: 'center',
          }}>
          <Text style={{ color: colors.muted, fontSize: 14 }}>{label}</Text>
          <PulseOnChange value={draft || '0'}>
            <Text style={{ color: colors.ink, fontSize: 34, fontWeight: '800', marginTop: 2 }}>
              {formatPhp(draftToCentavos(draft))}
            </Text>
          </PulseOnChange>
          {caption ? (
            <Text style={{ color: colors.muted, fontSize: 13, marginTop: 6 }}>{caption}</Text>
          ) : null}
        </View>
      ) : null}
      {showKeys ? (
        <View style={{ marginTop: showDisplay ? 16 : 0, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {KEYS.map((key) => (
            <ScalePress
              key={key}
              onPress={() => press(key)}
              scaleTo={0.94}
              style={{
                width: '31%',
                flexGrow: 1,
                height: 44,
                borderRadius: 18,
                backgroundColor: colors.card,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Text style={{ color: colors.ink, fontSize: 22, fontWeight: '600' }}>{key}</Text>
            </ScalePress>
          ))}
        </View>
      ) : null}
    </View>
  );
}
