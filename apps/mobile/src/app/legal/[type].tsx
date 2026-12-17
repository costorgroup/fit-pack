import { isLegalDocumentType, LEGAL_DOCUMENT_LABELS } from '@fitpack/contracts';
import { t } from '@fitpack/i18n';
import { Alert } from '@fitpack/ui-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator } from 'react-native';
import { SHint, STitle } from '@/components/custom/form-layout';
import { LegalMarkdown } from '@/components/custom/legal-markdown';
import { Screen } from '@/components/custom/screen';
import { useActiveLegalDocuments } from '@/lib/legal';

const dateFormat = new Intl.DateTimeFormat('sr-Latn-RS', { dateStyle: 'long' });

/** A legal document in force, as native text (sign-up keeps its form state underneath). */
const LegalDocumentScreen = () => {
  const { type } = useLocalSearchParams<{ type: string }>();
  const documents = useActiveLegalDocuments();
  const known = isLegalDocumentType(type);
  const doc = documents.data?.find((d) => d.type === type);
  const fallback = known ? LEGAL_DOCUMENT_LABELS[type] : 'Dokument';
  return (
    <Screen>
      <Stack.Screen options={{ title: doc?.title ?? fallback }} />
      {documents.isPending ? (
        <ActivityIndicator />
      ) : !doc ? (
        <Alert tone="warning" message={t('legal.notPublished')} />
      ) : (
        <>
          <STitle accessibilityRole="header">{doc.title}</STitle>
          <SHint>
            {t('legal.version', {
              version: doc.versionLabel,
              date: doc.effectiveAt ? dateFormat.format(new Date(doc.effectiveAt)) : '—',
            })}
          </SHint>
          {doc.pendingLegalReview ? (
            <Alert tone="warning" message={t('legal.draftNotice')} />
          ) : null}
          <LegalMarkdown content={doc.content} />
        </>
      )}
    </Screen>
  );
};

export default LegalDocumentScreen;
