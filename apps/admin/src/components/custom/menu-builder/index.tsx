'use client';

import type { Route } from 'next';
import {
  type TMealSlot,
  type TMenuCycleDetail,
  type TMenuDayAdmin,
  type TMenuOptionAdmin,
  unwrap,
} from '@fitpack/api-client';
import { CALORIE_TIERS } from '@fitpack/contracts';
import {
  Alert,
  Badge,
  Button,
  Card,
  FoodGroupPicture,
  IconButton,
  Skeleton,
  Switch,
} from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorMessage, formatDate, formatRsd, plural, TIER_LABELS } from '@/lib/catalog';
import { MENU_STATUS_LABELS, MENU_STATUS_TONES, modeShort, PLAN_KEYS } from '@/lib/plans';
import { useCan } from '@/lib/session';
import { SMuted, SRow, SRowLink, SSectionHeader, SSectionTitle, SStack } from '../catalog-layout';
import { ConfirmDialog } from '../confirm-dialog';
import { PageHeader } from '../page-header';
import { validity } from '../menu-rotations';
import { isOurDrag, readDrag, startDrag, type TDragItem } from './dnd';
import { ArchiveModal, OptionModal, PublishModal, RenameModal, useMenuSaver } from './modals';
import { RecipePanel } from './recipe-panel';
import {
  SAddDay,
  SBoard,
  SChecks,
  SDayChip,
  SDot,
  SDots,
  SDropHint,
  SItems,
  SLayout,
  SOption,
  SOptionBar,
  SSlotBox,
  STimeline,
  type TSlotTone,
} from './styles';

const TONES: Record<string, TSlotTone> = {
  BREAKFAST: 'warning',
  LUNCH: 'danger',
  DINNER: 'info',
  SNACK: 'success',
};
const toneOf = (slot: TMealSlot) => TONES[slot.mealCategory] ?? 'highlight';

const ARROW = (d: string) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);
const UP = ARROW('M12 19V5M5 12l7-7 7 7');
const DOWN = ARROW('M12 5v14M19 12l-7 7-7-7');

type TDelete =
  | { kind: 'option'; option: TMenuOptionAdmin }
  | { kind: 'day'; day: TMenuDayAdmin }
  | { kind: 'menu' };

/**
 * Menu builder (ADR 025): a timeline of rotation days, a searchable recipe list and one box
 * per meal group. Drag a recipe into a box for a new alternative, onto a meal to serve it
 * together, a meal onto another box or day to move it. Every change is saved at once.
 */
export const MenuBuilder = ({ id }: { id: string }) => {
  const can = useCan();
  const router = useRouter();
  const queryClient = useQueryClient();
  const saveMenu = useMenuSaver(id);
  const menu = useQuery({
    queryKey: PLAN_KEYS.menu(id),
    queryFn: () => unwrap(api.GET('/v1/admin/menus/{id}', { params: { path: { id } } })),
  });
  const kitchenId = menu.data?.kitchenId;
  const recipes = useQuery({
    queryKey: PLAN_KEYS.menuRecipes(kitchenId ?? ''),
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/menu-recipe-options', { params: { query: { kitchenId: kitchenId! } } }),
      ),
    enabled: !!kitchenId,
  });
  const slots = useQuery({
    queryKey: PLAN_KEYS.mealSlots,
    queryFn: () => unwrap(api.GET('/v1/public/meal-slots')),
    staleTime: Infinity,
  });
  const programs = useQuery({
    queryKey: PLAN_KEYS.programs,
    queryFn: () => unwrap(api.GET('/v1/admin/programs')),
  });

  const [dayIndex, setDayIndex] = useState(1);
  const [selectedRecipe, setSelectedRecipe] = useState<string | null>(null);
  const [editing, setEditing] = useState<TMenuOptionAdmin | null>(null);
  const [deleting, setDeleting] = useState<TDelete | null>(null);
  const [dialog, setDialog] = useState<'publish' | 'rename' | 'archive' | null>(null);
  const [over, setOver] = useState<string | null>(null);

  const done = (data: TMenuCycleDetail) => saveMenu(data);
  const addOption = useMutation({
    mutationFn: (input: { menuDayId: string; mealSlotId: string; recipeVersionIds: string[] }) =>
      unwrap(api.POST('/v1/admin/menus/{id}/options', { params: { path: { id } }, body: input })),
    onSuccess: (data) => {
      done(data);
      setSelectedRecipe(null);
    },
  });
  const patchOption = useMutation({
    mutationFn: (input: {
      optionId: string;
      body: {
        menuDayId?: string;
        mealSlotId?: string;
        recipeVersionIds?: string[];
        defaultPriority?: number;
      };
    }) =>
      unwrap(
        api.PATCH('/v1/admin/menu-options/{id}', {
          params: { path: { id: input.optionId } },
          body: input.body,
        }),
      ),
    onSuccess: (data) => {
      done(data);
      setSelectedRecipe(null);
    },
  });
  const addDay = useMutation({
    mutationFn: (copyFromDayId?: string) =>
      unwrap(
        api.POST('/v1/admin/menus/{id}/days', {
          params: { path: { id } },
          body: copyFromDayId ? { copyFromDayId } : {},
        }),
      ),
    onSuccess: (data) => {
      done(data);
      setDayIndex(data.lengthDays);
    },
  });
  const availability = useMutation({
    mutationFn: (input: { dayId: string; isAvailable: boolean }) =>
      unwrap(
        api.PUT('/v1/admin/menu-days/{id}/availability', {
          params: { path: { id: input.dayId } },
          body: { isAvailable: input.isAvailable },
        }),
      ),
    onSuccess: done,
  });
  const copy = useMutation({
    mutationFn: () =>
      unwrap(api.POST('/v1/admin/menus/{id}/copy', { params: { path: { id } }, body: {} })),
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: PLAN_KEYS.menus });
      router.push(`/menus/${data.id}` as Route);
    },
  });
  const remove = useMutation({
    mutationFn: async (target: TDelete) => {
      if (target.kind === 'option')
        return unwrap(
          api.DELETE('/v1/admin/menu-options/{id}', { params: { path: { id: target.option.id } } }),
        );
      if (target.kind === 'day')
        return unwrap(
          api.DELETE('/v1/admin/menu-days/{id}', { params: { path: { id: target.day.id } } }),
        );
      await unwrap(api.DELETE('/v1/admin/menus/{id}', { params: { path: { id } } }));
      return null;
    },
    onSuccess: async (data) => {
      if (!data) {
        await queryClient.invalidateQueries({ queryKey: PLAN_KEYS.menus });
        router.push('/menus' as Route);
        return;
      }
      done(data);
      setDayIndex((d) => Math.min(d, data.lengthDays));
      setDeleting(null);
    },
  });

  if (menu.isError) return <Alert tone="danger">{errorMessage(menu.error)}</Alert>;
  if (!menu.data || !slots.data) return <Skeleton height={480} />;
  const m = menu.data;
  const editable = m.status === 'DRAFT' && can('menus.write');
  const day = m.days.find((d) => d.dayIndex === dayIndex) ?? m.days[0]!;
  const activeSlots = slots.data;
  const busy =
    addOption.isPending || patchOption.isPending || addDay.isPending || availability.isPending;
  const failure = [addOption, patchOption, addDay, availability, copy].find(
    (x) => x.isError,
  )?.error;
  const recipeName = (rid: string) =>
    recipes.data?.find((r) => r.recipeVersionId === rid)?.recipeName;

  /** Drop on a meal box: a recipe becomes a new alternative, a meal moves here. */
  const dropOnSlot = (slot: TMealSlot, item: TDragItem | null) => {
    if (!item || !editable) return;
    if (item.type === 'recipe') {
      addOption.mutate({
        menuDayId: day.id,
        mealSlotId: slot.id,
        recipeVersionIds: [item.recipeVersionId],
      });
    } else {
      const option = day.options.find((o) => o.id === item.optionId);
      if (option && option.mealSlotId === slot.id) return;
      patchOption.mutate({
        optionId: item.optionId,
        body: { menuDayId: day.id, mealSlotId: slot.id },
      });
    }
  };
  /** Drop on a meal: a recipe joins it (served together). */
  const dropOnOption = (option: TMenuOptionAdmin, recipeVersionId: string) => {
    if (!editable || option.items.some((i) => i.recipeVersionId === recipeVersionId)) return;
    patchOption.mutate({
      optionId: option.id,
      body: { recipeVersionIds: [...option.items.map((i) => i.recipeVersionId), recipeVersionId] },
    });
  };
  /** Drop a meal on another day of the timeline: it moves there, same meal group. */
  const dropOnDay = (target: TMenuDayAdmin, item: TDragItem | null) => {
    if (!item || item.type !== 'option' || !editable || target.id === day.id) return;
    patchOption.mutate({ optionId: item.optionId, body: { menuDayId: target.id } });
  };
  /** Reorders alternatives: the first one is the default choice (after program tags). */
  const reorder = async (options: TMenuOptionAdmin[], index: number, delta: -1 | 1) => {
    const next = [...options];
    const to = index + delta;
    [next[index], next[to]] = [next[to]!, next[index]!];
    let last: TMenuCycleDetail | null = null;
    for (const [i, o] of next.entries()) {
      if (o.defaultPriority === (i + 1) * 10) continue;
      last = await unwrap(
        api.PATCH('/v1/admin/menu-options/{id}', {
          params: { path: { id: o.id } },
          body: { defaultPriority: (i + 1) * 10 },
        }),
      );
    }
    if (last) done(last);
  };

  const dropProps = (key: string, onDrop: (item: TDragItem | null) => void) =>
    editable
      ? {
          onDragOver: (e: React.DragEvent) => {
            if (!isOurDrag(e)) return;
            e.preventDefault();
            if (over !== key) setOver(key);
          },
          onDragLeave: (e: React.DragEvent) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null);
          },
          onDrop: (e: React.DragEvent) => {
            e.preventDefault();
            e.stopPropagation();
            setOver(null);
            onDrop(readDrag(e));
          },
        }
      : {};

  const deleteText =
    deleting?.kind === 'option'
      ? { title: `Ukloniti „${deleting.option.displayName}“ iz menija?`, description: undefined }
      : deleting?.kind === 'day'
        ? {
            title: `Ukloniti Dan ${deleting.day.dayIndex}?`,
            description:
              'Kasniji dani se pomeraju za jedno mesto napred, pa rotacija ostaje bez rupa.',
          }
        : {
            title: `Obrisati nacrt „${m.name}“?`,
            description: 'Briše se sa svim danima i obrocima.',
          };

  return (
    <SStack>
      <PageHeader
        title={m.name}
        description={`${m.kitchenName} · ${m.lengthDays} ${plural(m.lengthDays, 'dan', 'dana', 'dana')} u rotaciji · ${validity(m)}`}
        actions={
          <SRow>
            <Badge tone={MENU_STATUS_TONES[m.status as keyof typeof MENU_STATUS_TONES]}>
              {MENU_STATUS_LABELS[m.status as keyof typeof MENU_STATUS_LABELS]}
            </Badge>
            {m.todayDayIndex && <Badge tone="accent">Danas: Dan {m.todayDayIndex}</Badge>}
            {editable && (
              <Button variant="secondary" onClick={() => setDialog('rename')}>
                Preimenuj
              </Button>
            )}
            {m.status === 'DRAFT' && can('menus.publish') && (
              <Button onClick={() => setDialog('publish')}>Objavi…</Button>
            )}
            {m.status !== 'DRAFT' && can('menus.write') && (
              <Button variant="secondary" onClick={() => copy.mutate()} loading={copy.isPending}>
                Napravi izmenu (kopija)
              </Button>
            )}
            {m.status === 'PUBLISHED' && can('menus.publish') && (
              <Button variant="danger-soft" onClick={() => setDialog('archive')}>
                Arhiviraj…
              </Button>
            )}
            {editable && (
              <Button variant="danger-soft" onClick={() => setDeleting({ kind: 'menu' })}>
                Obriši
              </Button>
            )}
          </SRow>
        }
      />
      <SMuted>
        <SRowLink href={'/menus' as Route}>Svi meniji</SRowLink>
      </SMuted>
      {failure && <Alert tone="danger">{errorMessage(failure)}</Alert>}
      {m.status !== 'DRAFT' && (
        <Alert tone="info" title="Objavljen meni se ne menja">
          Za izmene napravite kopiju: menjate je kao nacrt i objavljujete sa novim datumom početka.
          Ovaj meni tada važi do dana pre toga.
        </Alert>
      )}

      <SLayout>
        <RecipePanel
          recipes={recipes.data ?? []}
          editable={editable}
          selected={selectedRecipe}
          onSelect={setSelectedRecipe}
        />

        <SStack>
          <Card as="section" padding="md" aria-labelledby="timeline-title">
            <SSectionHeader>
              <div>
                <SSectionTitle id="timeline-title">Dani rotacije</SSectionTitle>
                <p>
                  Posle poslednjeg dana meni kreće ispočetka. Obrok prevučen na drugi dan seli se
                  tamo.
                </p>
              </div>
            </SSectionHeader>
            <STimeline aria-label="Dani menija">
              {m.days.map((d) => (
                <li key={d.id}>
                  <SDayChip
                    type="button"
                    $active={d.dayIndex === day.dayIndex}
                    $over={over === `day:${d.id}`}
                    $off={!d.isAvailable}
                    aria-pressed={d.dayIndex === day.dayIndex}
                    onClick={() => setDayIndex(d.dayIndex)}
                    {...dropProps(`day:${d.id}`, (item) => dropOnDay(d, item))}
                  >
                    <strong>Dan {d.dayIndex}</strong>
                    <SDots aria-hidden="true">
                      {activeSlots.map((s) => (
                        <SDot
                          key={s.id}
                          $tone={toneOf(s)}
                          $empty={!d.options.some((o) => o.mealSlotId === s.id)}
                        />
                      ))}
                    </SDots>
                    <SMuted>
                      {!d.isAvailable
                        ? 'ne kuva se'
                        : `${d.options.length} ${plural(d.options.length, 'obrok', 'obroka', 'obroka')}`}
                    </SMuted>
                  </SDayChip>
                </li>
              ))}
              {editable && (
                <li>
                  <SAddDay
                    type="button"
                    onClick={() => addDay.mutate(undefined)}
                    disabled={busy}
                    aria-label="Dodaj prazan dan"
                  >
                    + Dan
                  </SAddDay>
                </li>
              )}
            </STimeline>
          </Card>

          <Card as="section" padding="lg" aria-labelledby="day-title">
            <SSectionHeader>
              <div>
                <SSectionTitle id="day-title">Dan {day.dayIndex}</SSectionTitle>
                <p>
                  {day.upcomingDates.length > 0
                    ? `Sledeći put: ${day.upcomingDates.map((d) => formatDate(d)).join(', ')}`
                    : 'Datumi se određuju kad se meni objavi.'}
                </p>
              </div>
              {editable && (
                <SRow>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => addDay.mutate(day.id)}
                    loading={addDay.isPending && addDay.variables === day.id}
                  >
                    Kopiraj dan na kraj
                  </Button>
                  {m.lengthDays > 1 && (
                    <Button
                      size="sm"
                      variant="danger-soft"
                      onClick={() => setDeleting({ kind: 'day', day })}
                    >
                      Ukloni dan
                    </Button>
                  )}
                </SRow>
              )}
            </SSectionHeader>
            {editable && (
              <Switch
                label="Kuhinja ovog dana ne kuva"
                description="Kupci tog dana ne dobijaju obroke iz ovog menija."
                checked={!day.isAvailable}
                onChange={(e) =>
                  availability.mutate({ dayId: day.id, isAvailable: !e.target.checked })
                }
              />
            )}
            {selectedRecipe && (
              <Alert tone="info" title={`Izabran recept: ${recipeName(selectedRecipe) ?? ''}`}>
                Kliknite „Dodaj ovde“ u grupi obroka ili „Služi uz ovo“ na obroku.{' '}
                <Button size="sm" variant="ghost" onClick={() => setSelectedRecipe(null)}>
                  Poništi izbor
                </Button>
              </Alert>
            )}
            <SBoard aria-busy={busy}>
              {activeSlots.map((slot) => {
                const options = day.options
                  .filter((o) => o.mealSlotId === slot.id)
                  .sort((a, b) => a.defaultPriority - b.defaultPriority);
                return (
                  <SSlotBox
                    key={slot.id}
                    aria-label={slot.label}
                    $tone={toneOf(slot)}
                    $over={over === `slot:${slot.id}`}
                    {...dropProps(`slot:${slot.id}`, (item) => dropOnSlot(slot, item))}
                  >
                    <header>
                      <h3>{slot.label}</h3>
                      <SMuted>
                        {options.length === 0
                          ? 'prazno'
                          : options.length === 1
                            ? '1 obrok'
                            : `${options.length} alternative`}
                      </SMuted>
                    </header>
                    {options.map((o, i) => (
                      <SOption
                        key={o.id}
                        $over={over === `option:${o.id}`}
                        $draggable={editable}
                        draggable={editable}
                        onDragStart={(e) => startDrag(e, { type: 'option', optionId: o.id })}
                        {...dropProps(`option:${o.id}`, (item) => {
                          if (item?.type === 'recipe') dropOnOption(o, item.recipeVersionId);
                          else dropOnSlot(slot, item);
                        })}
                      >
                        <SItems>
                          {o.items.map((item) => (
                            <li key={item.recipeVersionId}>
                              <FoodGroupPicture
                                illustration={item.illustration}
                                svgMarkup={item.svgMarkup}
                                size={28}
                              />
                              {item.recipeName}
                            </li>
                          ))}
                        </SItems>
                        {o.name && <SMuted>Za kupce: {o.name}</SMuted>}
                        <SRow>
                          {i === 0 && options.length > 1 && (
                            <Badge tone="accent">Podrazumevani</Badge>
                          )}
                          {CALORIE_TIERS.every((t) => o.portionTiers.includes(t)) ? (
                            <Badge>1300–3000 kcal</Badge>
                          ) : (
                            o.portionTiers.map((t) => <Badge key={t}>{TIER_LABELS[t]}</Badge>)
                          )}
                          {o.priceSupplement !== '0.00' && (
                            <Badge tone="highlight">+{formatRsd(o.priceSupplement)}</Badge>
                          )}
                          {o.programIds.map((pid) => (
                            <Badge key={pid} tone="info">
                              {programs.data?.find((p) => p.id === pid)?.name ?? 'Program'}
                            </Badge>
                          ))}
                          {o.holdingHours === null ? (
                            <Badge tone="danger">Rok nije potvrđen</Badge>
                          ) : (
                            <SMuted>
                              {o.holdingHours} h ·{' '}
                              {o.compatibleModes.map(modeShort).join(', ') || 'nijedna dostava'}
                            </SMuted>
                          )}
                        </SRow>
                        {editable && (
                          <SOptionBar>
                            <SRow>
                              <IconButton
                                label="Pomeri gore"
                                variant="ghost"
                                size="sm"
                                icon={UP}
                                disabled={i === 0 || busy}
                                onClick={() => void reorder(options, i, -1)}
                              />
                              <IconButton
                                label="Pomeri dole"
                                variant="ghost"
                                size="sm"
                                icon={DOWN}
                                disabled={i === options.length - 1 || busy}
                                onClick={() => void reorder(options, i, 1)}
                              />
                            </SRow>
                            <SRow>
                              {selectedRecipe &&
                                !o.items.some((x) => x.recipeVersionId === selectedRecipe) && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => dropOnOption(o, selectedRecipe)}
                                  >
                                    Služi uz ovo
                                  </Button>
                                )}
                              <Button size="sm" variant="secondary" onClick={() => setEditing(o)}>
                                Izmeni
                              </Button>
                              <Button
                                size="sm"
                                variant="danger-soft"
                                onClick={() => setDeleting({ kind: 'option', option: o })}
                              >
                                Ukloni
                              </Button>
                            </SRow>
                          </SOptionBar>
                        )}
                      </SOption>
                    ))}
                    {editable &&
                      (selectedRecipe ? (
                        <Button
                          variant="outline"
                          onClick={() =>
                            addOption.mutate({
                              menuDayId: day.id,
                              mealSlotId: slot.id,
                              recipeVersionIds: [selectedRecipe],
                            })
                          }
                        >
                          Dodaj ovde
                        </Button>
                      ) : (
                        <SDropHint>
                          {options.length === 0
                            ? 'Prevucite recept ovde'
                            : 'Prevucite recept ovde za još jednu alternativu'}
                        </SDropHint>
                      ))}
                  </SSlotBox>
                );
              })}
            </SBoard>
          </Card>

          {m.status === 'DRAFT' && (
            <Card as="section" padding="lg" aria-labelledby="check-title">
              <SSectionHeader>
                <SSectionTitle id="check-title">Provera pre objave</SSectionTitle>
                {m.check.canPublish ? (
                  <Badge tone="success">Spreman za objavu</Badge>
                ) : (
                  <Badge tone="danger">{m.check.errors.length} za ispravku</Badge>
                )}
              </SSectionHeader>
              {m.check.errors.length > 0 && (
                <SChecks aria-label="Greške">
                  {m.check.errors.map((e) => (
                    <li key={`${e.code}${e.message}`}>{e.message}</li>
                  ))}
                </SChecks>
              )}
              {m.check.warnings.length > 0 && (
                <>
                  <SMuted>Upozorenja (ne sprečavaju objavu):</SMuted>
                  <SChecks aria-label="Upozorenja">
                    {m.check.warnings.slice(0, 12).map((w) => (
                      <li key={`${w.code}${w.message}`}>{w.message}</li>
                    ))}
                  </SChecks>
                </>
              )}
              {m.check.errors.length === 0 && m.check.warnings.length === 0 && (
                <SMuted>Sve je u redu.</SMuted>
              )}
            </Card>
          )}
        </SStack>
      </SLayout>

      <OptionModal
        menuId={id}
        option={editing}
        programs={programs.data ?? []}
        onClose={() => setEditing(null)}
      />
      <PublishModal menu={m} open={dialog === 'publish'} onClose={() => setDialog(null)} />
      <RenameModal menu={m} open={dialog === 'rename'} onClose={() => setDialog(null)} />
      <ArchiveModal menu={m} open={dialog === 'archive'} onClose={() => setDialog(null)} />
      <ConfirmDialog
        open={deleting !== null}
        onClose={() => {
          remove.reset();
          setDeleting(null);
        }}
        title={deleteText.title}
        description={deleteText.description}
        confirmLabel={deleting?.kind === 'menu' ? 'Obriši' : 'Ukloni'}
        onConfirm={() => deleting && remove.mutate(deleting)}
        pending={remove.isPending}
        error={remove.isError ? errorMessage(remove.error) : null}
      />
    </SStack>
  );
};
