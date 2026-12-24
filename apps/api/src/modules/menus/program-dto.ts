import type { ProgramDto } from './dto/menu.dto.js';

export const toProgramDto = (p: ProgramDto): ProgramDto => ({
  id: p.id,
  code: p.code,
  name: p.name,
  description: p.description,
  proteinPercent: p.proteinPercent,
  carbsPercent: p.carbsPercent,
  fatPercent: p.fatPercent,
  isStrict: p.isStrict,
  priceGroup: p.priceGroup,
  sortOrder: p.sortOrder,
  isActive: p.isActive,
});
