import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { ScheduleService } from './schedule.service.js';

/**
 * Spec Workflow E: when a customer's allergens change, every future selection is re-checked.
 * Unsafe meals on editable days need a new choice; on locked days they go to SAFETY_REVIEW and
 * a change request alerts staff. Nothing is substituted automatically.
 */
@Injectable()
export class SafetyReassessmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly schedule: ScheduleService,
  ) {}

  async reassess(userId: string): Promise<{ flagged: number }> {
    const subs = await this.prisma.subscription.findMany({
      where: { userId, status: 'ACTIVE' },
      select: { id: true },
    });
    let flagged = 0;
    for (const { id } of subs) {
      flagged += await this.prisma.$transaction(async (tx) => {
        await this.schedule.lockSubscription(tx, id);
        const days = await tx.consumptionDay.findMany({
          where: {
            subscriptionId: id,
            status: { in: ['SCHEDULED', 'LOCKED', 'IN_PRODUCTION', 'PACKED'] },
          },
          select: { id: true },
        });
        if (days.length === 0) return 0;
        const plan = await this.schedule.loadPlan(tx, id);
        const before = await tx.mealSelection.count({
          where: {
            consumptionDayId: { in: days.map((d) => d.id) },
            status: { in: ['ACTION_REQUIRED', 'SAFETY_REVIEW'] },
          },
        });
        await this.schedule.ensureSelections(
          tx,
          plan,
          days.map((d) => d.id),
        );
        const review = await tx.mealSelection.findMany({
          where: { consumptionDayId: { in: days.map((d) => d.id) }, status: 'SAFETY_REVIEW' },
          select: { consumptionDayId: true },
        });
        for (const dayId of new Set(review.map((r) => r.consumptionDayId))) {
          const open = await tx.changeRequest.findFirst({
            where: { consumptionDayId: dayId, category: 'SAFETY_REVIEW', status: 'PENDING_REVIEW' },
          });
          if (!open) {
            await tx.changeRequest.create({
              data: {
                userId,
                subscriptionId: id,
                consumptionDayId: dayId,
                category: 'SAFETY_REVIEW',
                payload: { cause: 'ALLERGEN_PROFILE_CHANGED' },
                message:
                  'Kupac je promenio alergene posle zaključavanja dana. Obrok ne sme u proizvodnju dok se ne reši.',
              },
            });
          }
        }
        const after = await tx.mealSelection.count({
          where: {
            consumptionDayId: { in: days.map((d) => d.id) },
            status: { in: ['ACTION_REQUIRED', 'SAFETY_REVIEW'] },
          },
        });
        return Math.max(0, after - before);
      });
    }
    return { flagged };
  }
}
