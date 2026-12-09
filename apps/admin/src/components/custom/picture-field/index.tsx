'use client';

import { Alert, FoodGroupPicture, ILLUSTRATION_NAMES, SegmentedControl } from '@fitpack/ui-web';
import { useState } from 'react';
import {
  SFileLabel,
  SLibrary,
  SLook,
  SLookControls,
  SPictureBox,
  SPreview,
  SPreviewTile,
  SUpload,
} from './styles';
import type { TPicture, TPictureFieldProps } from './types';

/** Uploaded pictures are checked again on the server (scripts, links, size). */
const MAX_SVG_BYTES = 50_000;

export type { TPicture };

/** Round thumbnail of an ingredient picture (built-in drawing or uploaded SVG). */
export const PictureThumb = ({ picture, size = 40 }: { picture: TPicture; size?: number }) => (
  <SPictureBox style={{ width: size + 16, height: size + 16 }}>
    <FoodGroupPicture
      illustration={picture.illustration}
      svgMarkup={picture.svgMarkup}
      size={size}
    />
  </SPictureBox>
);

/**
 * Picture picker: a built-in drawing from the library or an uploaded SVG, with a live
 * preview of the customer tile. The upload wins when both are set (ADR 017).
 */
export const PictureField = ({ value, onChange, previewLabel, error }: TPictureFieldProps) => {
  const [source, setSource] = useState<'library' | 'upload'>(
    value.svgMarkup ? 'upload' : 'library',
  );
  const [fileError, setFileError] = useState<string | null>(null);

  const readFile = async (file: File | undefined) => {
    setFileError(null);
    if (!file) return;
    if (file.size > MAX_SVG_BYTES) {
      setFileError('SVG je prevelik (najviše 50 KB).');
      return;
    }
    const text = await file.text();
    if (!/<svg[\s>]/i.test(text)) {
      setFileError('Fajl nije SVG.');
      return;
    }
    onChange({ illustration: null, svgMarkup: text });
  };

  const shown =
    source === 'upload'
      ? { illustration: null, svgMarkup: value.svgMarkup }
      : { illustration: value.illustration, svgMarkup: null };

  return (
    <SLook>
      <SPreview aria-label="Pregled slike">
        <span>Pregled</span>
        <SPreviewTile>
          <FoodGroupPicture {...shown} size={56} />
          <strong>{previewLabel.trim() || 'Naziv'}</strong>
        </SPreviewTile>
      </SPreview>
      <SLookControls>
        <SegmentedControl
          legend="Izvor slike"
          value={source}
          onChange={(next) => {
            setSource(next);
            // Switching back to the library drops the upload (and the other way round).
            onChange(
              next === 'library'
                ? { illustration: value.illustration ?? 'plate', svgMarkup: null }
                : { illustration: null, svgMarkup: value.svgMarkup },
            );
          }}
          options={[
            { value: 'library', label: 'Iz biblioteke' },
            { value: 'upload', label: 'Otpremi SVG' },
          ]}
        />
        {source === 'library' ? (
          <SLibrary role="group" aria-label="Biblioteka slika">
            {ILLUSTRATION_NAMES.map((name) => (
              <button
                key={name}
                type="button"
                title={name}
                aria-label={name}
                aria-pressed={value.illustration === name}
                onClick={() => onChange({ illustration: name, svgMarkup: null })}
              >
                <FoodGroupPicture illustration={name} size={40} />
              </button>
            ))}
          </SLibrary>
        ) : (
          <SUpload>
            <SFileLabel>
              {value.svgMarkup ? 'Zameni SVG' : 'Izaberi SVG fajl'}
              <input
                type="file"
                accept=".svg,image/svg+xml"
                onChange={(e) => void readFile(e.target.files?.[0])}
              />
            </SFileLabel>
            <span>
              Samo jednostavne slike: bez skripti i spoljnih linkova, sa viewBox, do 50 KB. Najbolje
              izgledaju kvadratne slike bez pozadine.
            </span>
          </SUpload>
        )}
        {(fileError || error) && <Alert tone="danger">{fileError ?? error}</Alert>}
      </SLookControls>
    </SLook>
  );
};
