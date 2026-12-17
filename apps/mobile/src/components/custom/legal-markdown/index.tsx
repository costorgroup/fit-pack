import { useTheme } from '@emotion/react';
import { parseMarkdown, type TInline } from '@fitpack/utils';
import { Linking, Text } from 'react-native';
import { SBlocks, SBulletRow, SHeading, SParagraph } from './styles';

const Inline = ({ parts }: { parts: TInline[] }) => {
  const theme = useTheme();
  return (
    <>
      {parts.map((p, i) => {
        if (p.type === 'strong')
          return (
            <Text key={i} style={theme.typography.fonts.bold}>
              {p.value}
            </Text>
          );
        if (p.type === 'em')
          return (
            <Text key={i} style={{ fontStyle: 'italic' }}>
              {p.value}
            </Text>
          );
        if (p.type === 'link')
          return (
            <Text
              key={i}
              accessibilityRole="link"
              style={{ color: theme.colors.accent.text, textDecorationLine: 'underline' }}
              onPress={() => void Linking.openURL(p.href).catch(() => undefined)}
            >
              {p.value}
            </Text>
          );
        return p.value;
      })}
    </>
  );
};

/** A legal text from the safe Markdown subset, as native text (never HTML or a web view). */
export const LegalMarkdown = ({ content }: { content: string }) => (
  <SBlocks>
    {parseMarkdown(content).map((block, i) => {
      if (block.type === 'ul') {
        return (
          <SBlocks key={i}>
            {block.items.map((item, j) => (
              <SBulletRow key={j}>
                <SParagraph>•</SParagraph>
                <SParagraph style={{ flex: 1 }}>
                  <Inline parts={item} />
                </SParagraph>
              </SBulletRow>
            ))}
          </SBlocks>
        );
      }
      if (block.type === 'p') {
        return (
          <SParagraph key={i}>
            <Inline parts={block.inline} />
          </SParagraph>
        );
      }
      return (
        <SHeading key={i} $level={block.type === 'h2' ? 2 : 3} accessibilityRole="header">
          <Inline parts={block.inline} />
        </SHeading>
      );
    })}
  </SBlocks>
);
