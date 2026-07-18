import { Platform } from 'react-native';

export const colors = {
  canvas: '#F5F2EA',
  paper: '#FFFCF6',
  forest: '#173E36',
  forestSoft: '#2F5B50',
  sage: '#BFD0C5',
  sageLight: '#E4ECE6',
  gold: '#D7A94B',
  goldLight: '#F3E4BE',
  ink: '#1F2B27',
  muted: '#68746F',
  line: '#DCDDD4',
  danger: '#9B4E45',
  white: '#FFFFFF',
};

export const typography = {
  display: Platform.select({ web: 'Georgia, serif', default: 'serif' }),
  body: Platform.select({ web: 'Inter, ui-sans-serif, system-ui, sans-serif', default: 'sans-serif' }),
};

export const shadow = Platform.select({
  web: { boxShadow: '0 12px 36px rgba(23, 62, 54, 0.08)' } as const,
  default: { shadowColor: '#173E36', shadowOpacity: 0.1, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 3 },
});
