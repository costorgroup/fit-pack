import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { API_ERROR_CODES, type TApiErrorCode } from './error-codes.js';

export class ErrorResponseDto {
  @ApiProperty({ example: 422 })
  statusCode: number;

  @ApiProperty({ enum: API_ERROR_CODES, enumName: 'ApiErrorCode' })
  code: TApiErrorCode;

  @ApiProperty({ description: 'User-facing message in Serbian (sr-Latn).' })
  message: string;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: { type: 'array', items: { type: 'string' } },
    example: { email: ['Unesite ispravnu adresu e-pošte.'] },
  })
  fieldErrors?: Record<string, string[]>;

  @ApiProperty({ description: 'Correlates logs, audit entries and support tickets.' })
  requestId: string;
}
