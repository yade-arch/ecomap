// Floating assistant (bottom-right): answers from the built-in FAQ first (free, offline); only
// unmatched questions go to the `assistant` server function. If that function is unavailable or
// its free quota is used up, the assistant says so instead of answering (no paid calls).
import { Ionicons } from '@expo/vector-icons';
import { type ComponentRef, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ds, softShadow } from '@/earthcare/components/design';
import { useI18n } from '@/i18n';
import { supabase } from '@/lib/supabase';

import { matchFaq, SUGGESTIONS, TOPICS } from './faq';
import { paper, themed } from '@/ui/mode';

type Msg = { from: 'me' | 'bot'; text: string };

const HELLO = 'Merhaba! Ben EarthCare asistanıyım. Uygulama, puanlar, Dünyam ya da çevre hakkında sorabilirsin.';
const UNAVAILABLE = TOPICS;

async function askModel(question: string, language: string, history: Msg[]): Promise<string | null> {
  try {
    // the last few turns, so follow-up questions ("and how many?") make sense
    const recent = history.slice(-6).map((m) => ({ role: m.from === 'me' ? 'user' : 'model', text: m.text.slice(0, 400) }));
    const { data, error } = await supabase.functions.invoke('assistant', { body: { question, language, history: recent } });
    if (error || !data || typeof data.answer !== 'string') return null;
    return data.answer;
  } catch {
    return null;
  }
}

export function AssistantButton({ bottom = 16 }: { bottom?: number }) {
  const insets = useSafeAreaInsets();
  const { language } = useI18n();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([{ from: 'bot', text: HELLO }]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const send = async (raw: string) => {
    const q = raw.trim();
    if (!q || busy) return;
    setText('');
    const history = msgs.slice(1);
    setMsgs((m) => [...m, { from: 'me', text: q }]);
    // the built-in answers are Turkish: other languages ask the model first and fall back to them
    const local = matchFaq(q);
    let answer = language === 'tr' ? local : null;
    if (!answer) {
      setBusy(true);
      answer = (await askModel(q, language, history)) ?? local ?? UNAVAILABLE;
      setBusy(false);
    }
    setMsgs((m) => [...m, { from: 'bot', text: answer ?? UNAVAILABLE }]);
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
  };

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Asistana sor" onPress={() => setOpen(true)} style={({ pressed }) => [styles.fab, { bottom }, pressed && { opacity: 0.85 }]}>
        <Ionicons name="chatbubble-ellipses" size={26} color="#fff" />
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} accessibilityLabel="Kapat" />
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 10 }]}>
            <View style={styles.head}>
              <Ionicons name="sparkles" size={18} color={ds.gradTo} />
              <Text style={styles.title}>EarthCare Asistanı</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Kapat" onPress={() => setOpen(false)} hitSlop={10}>
                <Ionicons name="close" size={22} color={ds.ink} />
              </Pressable>
            </View>
            <ScrollView ref={scroll} style={styles.list} contentContainerStyle={{ gap: 8, padding: 12 }}>
              {msgs.map((m, i) => (
                <View key={i} style={[styles.bubble, m.from === 'me' ? styles.me : styles.bot]}>
                  <Text style={[styles.bubbleText, m.from === 'me' && { color: '#fff' }]}>{m.text}</Text>
                </View>
              ))}
              {busy ? <ActivityIndicator color={ds.gradTo} style={{ alignSelf: 'flex-start' }} /> : null}
            </ScrollView>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {SUGGESTIONS.map((s) => (
                <Pressable key={s} onPress={() => void send(s)} style={styles.chip}>
                  <Text style={styles.chipText}>{s}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <View style={styles.inputRow}>
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder="Sorunu yaz…"
                placeholderTextColor={ds.sub}
                style={styles.input}
                onSubmitEditing={() => void send(text)}
                returnKeyType="send"
                maxLength={300}
              />
              <Pressable accessibilityRole="button" accessibilityLabel="Gönder" onPress={() => void send(text)} style={styles.sendBtn}>
                <Ionicons name="send" size={18} color="#fff" />
              </Pressable>
            </View>
            <Text style={styles.note}>Yapay zekâ yanılabilir. Önemli konularda resmi kaynaklara danış.</Text>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = themed(() => StyleSheet.create({
  fab: { position: 'absolute', right: 16, width: 56, height: 56, borderRadius: 28, backgroundColor: ds.gradTo, alignItems: 'center', justifyContent: 'center', ...softShadow },
  backdrop: { flex: 1, backgroundColor: 'rgba(10,30,40,0.35)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: paper, maxHeight: '80%', width: '100%', maxWidth: 640, alignSelf: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: ds.cardBorder },
  title: { flex: 1, fontSize: 16, fontWeight: '900', color: ds.ink },
  list: { flexGrow: 0, minHeight: 200 },
  bubble: { maxWidth: '85%', paddingHorizontal: 12, paddingVertical: 9 },
  me: { alignSelf: 'flex-end', backgroundColor: ds.gradTo },
  bot: { alignSelf: 'flex-start', backgroundColor: ds.track },
  bubbleText: { fontSize: 14, lineHeight: 20, color: ds.ink },
  chips: { gap: 8, paddingHorizontal: 12, paddingVertical: 6 },
  chip: { borderWidth: 1, borderColor: ds.cardBorder, paddingHorizontal: 10, paddingVertical: 6 },
  chipText: { fontSize: 12.5, color: ds.ink },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 6 },
  input: { flex: 1, height: 44, borderWidth: 1, borderColor: ds.cardBorder, paddingHorizontal: 12, fontSize: 14, color: ds.ink },
  sendBtn: { width: 44, height: 44, backgroundColor: ds.gradTo, alignItems: 'center', justifyContent: 'center' },
  note: { fontSize: 11, color: ds.sub, paddingHorizontal: 12, paddingTop: 6 },
}));
