import styled from '@emotion/native';
import { unwrap } from '@fitpack/api-client';
import { formatInstant } from '@fitpack/contracts';
import { Alert, Button, Textarea } from '@fitpack/ui-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { SHint, STitle } from '@/components/custom/form-layout';
import { Screen } from '@/components/custom/screen';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { SUPPORT_KEY } from './index';

const SBubble = styled.View<{ fromUs: boolean }>(({ theme, fromUs }) => ({
  alignSelf: fromUs ? 'flex-start' : 'flex-end',
  maxWidth: '88%',
  padding: theme.spacingNumber[3],
  borderRadius: theme.radii.lg,
  borderWidth: 1,
  borderColor: theme.colors.border.subtle,
  backgroundColor: fromUs ? theme.colors.surface.primary : theme.colors.accent.soft,
  gap: 4,
}));
const SText = styled.Text(({ theme }) => ({
  color: theme.colors.text.primary,
  fontSize: theme.typography.sizesNumber.md,
}));

/** One conversation with support on the phone. */
const SupportThreadScreen = () => {
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  const queryClient = useQueryClient();
  const key = [...SUPPORT_KEY, id];
  const thread = useQuery({
    queryKey: key,
    queryFn: () => unwrap(api.GET('/v1/me/support/threads/{id}', { params: { path: { id } } })),
    enabled: !!id,
  });
  const [text, setText] = useState('');
  const reply = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/me/support/threads/{id}/messages', {
          params: { path: { id } },
          body: { text },
        }),
      ),
    onSuccess: (t) => {
      setText('');
      queryClient.setQueryData(key, t);
      void queryClient.invalidateQueries({ queryKey: SUPPORT_KEY, exact: true });
    },
  });
  if (!thread.data) {
    return (
      <Screen>
        {thread.error ? (
          <Alert tone="danger" message={errorMessage(thread.error)} />
        ) : (
          <ActivityIndicator />
        )}
      </Screen>
    );
  }
  const t = thread.data;
  return (
    <Screen onRefresh={() => void thread.refetch()} refreshing={thread.isRefetching}>
      <STitle accessibilityRole="header">{t.subject}</STitle>
      <SHint>S-{t.number}</SHint>
      {t.messages.map((m) => (
        <SBubble key={m.id} fromUs={m.fromUs}>
          <SText>{m.text}</SText>
          <SHint>
            {m.fromUs ? 'FitPack podrška' : 'Vi'} · {formatInstant(m.createdAt)}
          </SHint>
        </SBubble>
      ))}
      <Textarea label="Vaš odgovor" value={text} onChangeText={setText} maxLength={10_000} />
      {reply.error ? <Alert tone="danger" message={errorMessage(reply.error)} /> : null}
      <Button
        label="Pošalji"
        onPress={() => reply.mutate()}
        loading={reply.isPending}
        disabled={!text.trim()}
      />
    </Screen>
  );
};

export default SupportThreadScreen;
