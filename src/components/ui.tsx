import type { PropsWithChildren, ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { Link, router, usePathname } from 'expo-router';
import { colors, shadow, typography } from '@/constants/theme';

export function Screen({ children, scroll = true }: PropsWithChildren<{ scroll?: boolean }>) {
  const content = <View style={styles.shell}>{children}</View>;
  return scroll ? <ScrollView style={styles.screen} contentContainerStyle={styles.scroll}>{content}</ScrollView> : <View style={[styles.screen, styles.static]}>{content}</View>;
}

export function Eyebrow({ children }: PropsWithChildren) {
  return <Text style={styles.eyebrow}>{children}</Text>;
}

export function Title({ children, size = 'large' }: PropsWithChildren<{ size?: 'large' | 'medium' }>) {
  return <Text accessibilityRole="header" style={[styles.title, size === 'medium' && styles.titleMedium]}>{children}</Text>;
}

export function Body({ children, muted = false, style }: PropsWithChildren<{ muted?: boolean; style?: ViewStyle }>) {
  return <Text style={[styles.body, muted && styles.muted, style as object]}>{children}</Text>;
}

export function Card({ children, style }: PropsWithChildren<{ style?: ViewStyle }>) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Button({
  children,
  onPress,
  variant = 'primary',
  disabled,
  accessibilityLabel,
}: PropsWithChildren<{ onPress: () => void; variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; disabled?: boolean; accessibilityLabel?: string }>) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, styles[`button_${variant}`], pressed && styles.pressed, disabled && styles.disabled]}
    >
      <Text style={[styles.buttonText, variant === 'primary' && styles.buttonTextPrimary, variant === 'danger' && styles.buttonTextDanger]}>{children}</Text>
    </Pressable>
  );
}

export function IconButton({ label, icon, onPress, disabled }: { label: string; icon: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed, disabled && styles.disabled]}>
      <Text style={styles.iconText}>{icon}</Text>
    </Pressable>
  );
}

export function TopBar({ title, back, action }: { title: string; back?: boolean; action?: ReactNode }) {
  return (
    <View style={styles.topBar}>
      {back ? <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.back}><Text style={styles.backText}>‹</Text></Pressable> : <View style={styles.back} />}
      <Text numberOfLines={1} style={styles.topTitle}>{title}</Text>
      <View style={styles.topAction}>{action}</View>
    </View>
  );
}

export function BottomNav() {
  const path = usePathname();
  return (
    <View style={styles.nav}>
      <Link href="/" asChild><Pressable style={styles.navItem}><Text style={[styles.navText, path === '/' && styles.navActive]}>Library</Text></Pressable></Link>
      <Link href="/journal" asChild><Pressable style={styles.navItem}><Text style={[styles.navText, path === '/journal' && styles.navActive]}>Journal</Text></Pressable></Link>
      <Link href="/about" asChild><Pressable style={styles.navItem}><Text style={[styles.navText, path === '/about' && styles.navActive]}>About</Text></Pressable></Link>
    </View>
  );
}

export function Pill({ children, tone = 'sage' }: PropsWithChildren<{ tone?: 'sage' | 'gold' }>) {
  return <View style={[styles.pill, tone === 'gold' && styles.pillGold]}><Text style={styles.pillText}>{children}</Text></View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  static: { alignItems: 'center' },
  scroll: { flexGrow: 1, alignItems: 'center' },
  shell: { width: '100%', maxWidth: 720, flex: 1, paddingHorizontal: 20, paddingBottom: 112 },
  eyebrow: { color: colors.forestSoft, fontFamily: typography.body, fontSize: 12, fontWeight: '700', letterSpacing: 1.6, textTransform: 'uppercase' },
  title: { color: colors.forest, fontFamily: typography.display, fontSize: 38, lineHeight: 44, letterSpacing: -0.8 },
  titleMedium: { fontSize: 28, lineHeight: 34 },
  body: { color: colors.ink, fontFamily: typography.body, fontSize: 16, lineHeight: 24 },
  muted: { color: colors.muted },
  card: { backgroundColor: colors.paper, borderColor: colors.line, borderWidth: 1, borderRadius: 24, padding: 20, ...shadow },
  button: { minHeight: 48, borderRadius: 16, paddingHorizontal: 19, paddingVertical: 13, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'transparent' },
  button_primary: { backgroundColor: colors.forest },
  button_secondary: { backgroundColor: colors.sageLight, borderColor: colors.sage },
  button_ghost: { backgroundColor: 'transparent', borderColor: colors.line },
  button_danger: { backgroundColor: '#F8ECE9', borderColor: '#E7C5BF' },
  buttonText: { color: colors.forest, fontFamily: typography.body, fontSize: 15, fontWeight: '700' },
  buttonTextPrimary: { color: colors.white },
  buttonTextDanger: { color: colors.danger },
  pressed: { opacity: 0.72, transform: [{ scale: 0.99 }] },
  disabled: { opacity: 0.42 },
  iconButton: { width: 44, height: 44, borderRadius: 14, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paper },
  iconText: { fontSize: 19, color: colors.forest, fontWeight: '700' },
  topBar: { minHeight: 72, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  backText: { color: colors.forest, fontSize: 36, lineHeight: 38 },
  topTitle: { flex: 1, textAlign: 'center', color: colors.forest, fontFamily: typography.body, fontSize: 15, fontWeight: '700' },
  topAction: { width: 80, alignItems: 'flex-end' },
  nav: { position: 'absolute', left: 16, right: 16, bottom: 16, minHeight: 64, maxWidth: 680, alignSelf: 'center', flexDirection: 'row', backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line, borderRadius: 22, padding: 6, ...shadow },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 17 },
  navText: { color: colors.muted, fontFamily: typography.body, fontSize: 13, fontWeight: '700' },
  navActive: { color: colors.forest, backgroundColor: colors.sageLight, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 13, overflow: 'hidden' },
  pill: { alignSelf: 'flex-start', backgroundColor: colors.sageLight, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  pillGold: { backgroundColor: colors.goldLight },
  pillText: { color: colors.forest, fontSize: 12, fontWeight: '700' },
});
