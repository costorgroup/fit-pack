import { type PrismaClient } from '../../src/generated/prisma/client.js';
import { DISHES_EN } from './dishes.js';
import { FAQ_EN, PAGES_EN } from './texts.js';

/** Fills in missing English texts; one written or changed in admin is never overwritten. */
export const fillEnglish = async (prisma: PrismaClient) => {
  let filled = 0;
  for (const [slug, nameEn] of Object.entries(DISHES_EN)) {
    filled += (await prisma.recipe.updateMany({ where: { slug, nameEn: null }, data: { nameEn } }))
      .count;
  }
  for (const [slug, data] of Object.entries(PAGES_EN)) {
    filled += (await prisma.cmsPage.updateMany({ where: { slug, bodyEn: null }, data })).count;
  }
  for (const [question, data] of Object.entries(FAQ_EN)) {
    filled += (await prisma.faqEntry.updateMany({ where: { question, answerEn: null }, data }))
      .count;
  }
  return filled;
};
