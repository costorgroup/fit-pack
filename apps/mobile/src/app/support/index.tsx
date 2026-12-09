import styled from '@emotion/native';
import { unwrap } from '@fitpack/api-client';
import { formatInstant } from '@fitpack/contracts';
import { Alert, Badge, Button, Card, Input, Textarea } from '@fitpack/ui-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable } from 'react-native';
import { SCardTitle, SHint, SLead, STitle } from '@/components/custom/form-layout';
import { Screen } from '@/components/custom/screen';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

export const SUPPORT_KEY = ['me', 'support'] as const;

const SRow = styled.View(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: theme.spacingNumber[3],
}));

/** Podrška on the phone (ADR 032): conversations and a new message. */
const SupportScreen = () => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const threads = useQuery({
    queryKey: SUPPORT_KEY,
    queryFn: () => unwrap(api.GET('/v1/me/support/threads')),
  });
  const [writing, setWriting] = useState(false);
  const [subject, setSubject] = useState('');
  const [text, setText] = useState('');
  const create = useMutation({
    mutationFn: () => unwrap(api.POST('/v1/me/support/threads', { body: { subject, text } })),
    onSuccess: (t) => {
      void queryClient.invalidateQueries({ queryKey: SUPPORT_KEY });
      setWriting(false);
      setSubject('');
      setText('');
      router.push({ pathname: '/support/[id]', params: { id: t.id } });
    },
  });

  return (
    <Screen onRefresh={() => void threads.refetch()} refreshing={threads.isRefetching}>
      <STitle accessibilityRole="header">Podrška</STitle>
      <SLead>
        Pišite nam o dostavi, obrocima, plaćanju ili nalogu. Odgovaramo ovde i e-poštom.
      </SLead>
      {writing ? (
        <Card>
          <SCardTitle>Nova poruka</SCardTitle>
          <Input label="Naslov" value={subject} onChangeText={setSubject} maxLength={200} />
          <Textarea label="Poruka" value={text} onChangeText={setText} maxLength={10_000} />
          {create.error ? <Alert tone="danger" message={errorMessage(create.error)} /> : null}
          <Button
            label="Pošalji"
            onPress={() => create.mutate()}
            loading={create.isPending}
            disabled={subject.trim().length < 3 || !text.trim()}
          />
          <Button label="Otkaži" variant="ghost" onPress={() => setWriting(false)} />
        </Card>
      ) : (
        <Button label="Nova poruka" onPress={() => setWriting(true)} />
      )}
      {threads.isPending ? <ActivityIndicator /> : null}
      {threads.error ? <Alert tone="danger" message={errorMessage(threads.error)} /> : null}
      {threads.data?.length === 0 && !writing ? (
        <SHint>Još niste pisali podršci. Tu smo kad god zatreba.</SHint>
      ) : null}
      {threads.data?.map((t) => (
        <Pressable
          key={t.id}
          accessibilityRole="link"
          onPress={() => router.push({ pathname: '/support/[id]', params: { id: t.id } })}
        >
          <Card>
            <SRow>
              <SCardTitle style={{ flexShrink: 1 }}>{t.subject}</SCardTitle>
              <Badge
                label={t.answered ? 'Novi odgovor' : t.status === 'RESOLVED' ? 'Rešeno' : 'Poslato'}
                tone={t.answered ? 'success' : 'neutral'}
              />
            </SRow>
            <SHint>
              S-{t.number} · {formatInstant(t.lastMessageAt)}
            </SHint>
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
};

export default SupportScreen;
