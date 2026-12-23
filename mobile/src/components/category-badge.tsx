import { View } from 'react-native';

import { categoryTint, Icon, iconForCategory } from '@/components/icon';

export function CategoryBadge({
  name,
  icon,
  size = 40,
}: {
  name: string;
  icon?: string;
  size?: number;
}) {
  const tint = categoryTint(name);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: tint.bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Icon name={iconForCategory(name, icon)} color={tint.fg} size={size * 0.45} />
    </View>
  );
}
