// A compact picker: a button with the current value; tapping it opens a sheet at most half the
// screen tall with a scrollable list. Tapping outside or choosing closes it. Long lists get a search box.
import { Ionicons } from '@expo/vector-icons';
import { type ComponentProps, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ds } from '@/earthcare/components/design';
import { useI18n } from '@/i18n';
import { paper, themed } from '@/ui/mode';

export interface SelectOption<T extends string> {
  value: T;
  label: string;
}

/** Turkish letters compared without their marks, so "mugla" finds "Muğla". */
const fold = (s: string) =>
  s.toLocaleLowerCase('tr').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u');

export function SelectField<T extends string>({
  value,
  options,
  onChange,
  title,
  placeholder,
  icon = 'chevron-down',
}: {
  value: T | null;
  options: readonly SelectOption<T>[];
  onChange: (value: T) => void;
  title: string;
  placeholder?: string;
  icon?: ComponentProps<typeof Ionicons>['name'];
}) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const current = options.find((o) => o.value === value);
  const searchable = options.length > 12;
  const shown = query.trim() ? options.filter((o) => fold(o.label).includes(fold(query.trim()))) : options;

  const close = () => {
    setOpen(false);
    setQuery('');
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${current?.label ?? placeholder ?? ''}`}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(true)}
        style={styles.field}>
        <Ionicons name={icon} size={18} color={ds.gradTo} />
        <Text style={[styles.fieldText, !current && styles.placeholder]} numberOfLines={1}>
          {current?.label ?? placeholder ?? title}
        </Text>
        <Ionicons name="chevron-down" size={18} color={ds.sub} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
          <Pressable style={styles.backdrop} onPress={close} accessibilityLabel={t('common.close')}>
            <Pressable style={[styles.sheet, { maxHeight: height * 0.52, paddingBottom: insets.bottom + 8 }]} onPress={() => {}}>
              <View style={styles.head}>
                <Text style={styles.title}>{title}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={close} hitSlop={12}>
                  <Ionicons name="close" size={22} color={ds.ink} />
                </Pressable>
              </View>
              {searchable ? (
                <TextInput value={query} onChangeText={setQuery} placeholder={t('picker.search')} placeholderTextColor={ds.sub} autoCorrect={false} style={styles.search} />
              ) : null}
              <FlatList
                data={shown as SelectOption<T>[]}
                keyExtractor={(o) => o.value}
                style={styles.list}
                keyboardShouldPersistTaps="handled"
                ListEmptyComponent={<Text style={styles.empty}>{t('picker.noResult')}</Text>}
                renderItem={({ item }) => {
                  const on = item.value === value;
                  return (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      onPress={() => {
                        close();
                        if (!on) onChange(item.value);
                      }}
                      style={({ pressed }) => [styles.option, on && styles.optionOn, pressed && styles.pressed]}>
                      <Text style={[styles.optionText, on && styles.optionTextOn]}>{item.label}</Text>
                      {on ? <Ionicons name="checkmark" size={20} color={ds.gradTo} /> : null}
                    </Pressable>
                  );
                }}
              />
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = themed(() => StyleSheet.create({
  fill: { flex: 1 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 14, backgroundColor: paper, borderWidth: 1, borderColor: ds.cardBorder },
  fieldText: { flex: 1, fontSize: 15, fontWeight: '700', color: ds.ink },
  placeholder: { color: ds.sub, fontWeight: '500' },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(8,24,17,0.45)' },
  sheet: { width: '100%', maxWidth: 520, alignSelf: 'center', backgroundColor: paper, paddingHorizontal: 16, paddingTop: 14, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 17, fontWeight: '900', color: ds.ink },
  search: { minHeight: 44, paddingHorizontal: 12, borderWidth: 1, borderColor: ds.cardBorder, color: ds.ink, fontSize: 15 },
  list: { flexShrink: 1 },
  option: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 46, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: ds.cardBorder },
  optionOn: { backgroundColor: 'rgba(22,163,74,0.14)' },
  optionText: { fontSize: 15, color: ds.ink },
  optionTextOn: { fontWeight: '800', color: ds.gradTo },
  pressed: { opacity: 0.7 },
  empty: { textAlign: 'center', color: ds.sub, paddingVertical: 20 },
}));
