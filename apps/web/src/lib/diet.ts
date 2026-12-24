/**
 * No programs on a meal = it is offered in every one. The page may still hold a cached API answer
 * from before `programIds` existed, so the field can be missing for a few minutes after a deploy.
 */
export const isOffered = (option: { programIds?: string[] }, programId: string | undefined) =>
  !programId || !option.programIds?.length || option.programIds.includes(programId);
