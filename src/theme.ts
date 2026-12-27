import { ThemeConfig } from 'antd';

/** All colors of the app. src/index.css repeats the ones that plain styles need as variables. */
export const colors = {
  primary: '#4F46E5',
  primaryLight: '#EEF0FE',
  page: '#F5F6FA',
  surface: '#FFFFFF',
  border: '#E4E6EF',
  text: '#1F2333',
  textSecondary: '#5B6178',
  income: '#15803D',
  spending: '#C81E1E',
  warning: '#F0A020',
} as const;

export const fontFamily = "'Inter Variable', system-ui, sans-serif";

export const theme: ThemeConfig = {
  token: {
    colorPrimary: colors.primary,
    colorLink: colors.primary,
    colorSuccess: colors.income,
    colorError: colors.spending,
    colorWarning: colors.warning,
    colorBgLayout: colors.page,
    colorBorderSecondary: colors.border,
    colorTextBase: colors.text,
    colorText: colors.text,
    colorTextSecondary: colors.textSecondary,
    colorTextDescription: colors.textSecondary,
    controlHeight: 36,
    controlHeightLG: 44,
    borderRadius: 8,
    borderRadiusLG: 12,
    fontFamily,
    fontSize: 14,
  },
  components: {
    Button: {
      contentFontSizeLG: 15,
      fontWeight: 600,
    },
    Menu: {
      activeBarBorderWidth: 0,
      collapsedWidth: 64,
      iconSize: 18,
      collapsedIconSize: 18,
      itemHeight: 44,
      itemSelectedBg: colors.primaryLight,
      itemSelectedColor: colors.primary,
    },
  },
};
