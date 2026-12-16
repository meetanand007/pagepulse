import type { CSSProperties } from 'react';
import { useMemo } from 'react';
import { useTheme } from '../context/ThemeContext';
import type { CopyStatus } from '../types/api';
import { usePrefersReducedMotion } from './useMotion';

export interface ChartThemePalette {
  isDark: boolean;
  animate: boolean;
  gridColor: string;
  textPrimary: string;
  textSecondary: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  primarySeries: string;
  secondarySeries: string;
  tertiarySeries: string;
  copyStatusColors: Record<CopyStatus, string>;
  memberActivityColors: Record<'Active' | 'Inactive', string>;
  tooltipStyle: CSSProperties;
  tooltipLabelStyle: CSSProperties;
  tooltipItemStyle: CSSProperties;
}

export function useChartTheme(): ChartThemePalette {
  const { theme } = useTheme();
  const reducedMotion = usePrefersReducedMotion();
  const isDark = theme === 'dark';

  return useMemo(() => {
    const textPrimary = isDark ? '#F5F4F1' : '#111111';
    const textSecondary = isDark ? '#B0AEA9' : '#626262';
    const surface = isDark ? '#171717' : '#FBFAF8';
    const surfaceElevated = isDark ? '#202020' : '#FFFFFF';
    const border = isDark ? '#343434' : '#D9D5CF';
    const gridColor = isDark ? '#303030' : '#DEDAD4';
    const primarySeries = isDark ? '#F2F0EC' : '#171717';
    const secondarySeries = isDark ? '#8E8C87' : '#78756F';
    const tertiarySeries = isDark ? '#86B69A' : '#3D765B';

    return {
      isDark,
      animate: !reducedMotion,
      gridColor,
      textPrimary,
      textSecondary,
      surface,
      surfaceElevated,
      border,
      primarySeries,
      secondarySeries,
      tertiarySeries,
      copyStatusColors: {
        available: tertiarySeries,
        issued: primarySeries,
        maintenance: isDark ? '#D7A968' : '#A87532',
        lost: isDark ? '#D58A8A' : '#A64C4C',
      },
      memberActivityColors: {
        Active: primarySeries,
        Inactive: isDark ? '#5A5A56' : '#D9D5CF',
      },
      tooltipStyle: {
        backgroundColor: surfaceElevated,
        border: `1px solid ${border}`,
        borderRadius: '10px',
        fontSize: '12px',
        color: textPrimary,
        boxShadow: isDark
          ? '0 14px 28px -8px rgba(0, 0, 0, 0.55)'
          : '0 10px 24px -8px rgba(17, 17, 17, 0.14)',
        padding: '8px 12px',
      },
      tooltipLabelStyle: {
        color: textPrimary,
        fontWeight: 600,
        marginBottom: '4px',
      },
      tooltipItemStyle: {
        color: textSecondary,
        padding: '1px 0',
      },
    };
  }, [isDark, reducedMotion]);
}
