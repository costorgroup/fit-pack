import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception.js';
import { checkSvg } from './svg.js';

/**
 * Normalizes a picture input: an uploaded SVG (validated, ADR 017) wins over a built-in
 * illustration key. Returns undefined when the input does not touch the picture.
 */
export const pictureFields = (dto: {
  illustration?: string | null;
  svgMarkup?: string | null;
}): { illustration: string | null; svgMarkup: string | null } | undefined => {
  if (dto.illustration === undefined && dto.svgMarkup === undefined) return undefined;
  if (dto.svgMarkup) {
    const check = checkSvg(dto.svgMarkup);
    if (!check.ok) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        svgMarkup: [check.reason],
      });
    }
    return { illustration: null, svgMarkup: check.svg };
  }
  return { illustration: dto.illustration ?? null, svgMarkup: null };
};

/** Audit entries keep a marker instead of the full markup. */
export const auditPicture = <T extends { svgMarkup?: string | null }>(value: T): T => ({
  ...value,
  ...(value.svgMarkup ? { svgMarkup: '[svg]' } : {}),
});
