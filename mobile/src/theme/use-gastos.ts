import { gastos, type GastosPalette } from '@/theme/tokens';
import { useThemePreference } from '@/theme/theme-provider';

export function useGastos(): { dark: boolean; colors: GastosPalette } {
  const { resolved } = useThemePreference();
  const dark = resolved === 'dark';
  return { dark, colors: dark ? gastos.dark : gastos.light };
}
