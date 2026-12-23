import { kubo, type KuboPalette } from '@/theme/tokens';
import { useThemePreference } from '@/theme/theme-provider';

export function useKubo(): { dark: boolean; colors: KuboPalette } {
  const { resolved } = useThemePreference();
  const dark = resolved === 'dark';
  return { dark, colors: dark ? kubo.dark : kubo.light };
}
