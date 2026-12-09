'use client';

import {
  type TMenuCycleDetail,
  type TMenuOptionAdmin,
  type TProgram,
  unwrap,
} from '@fitpack/api-client';
import {
  Alert,
  Button,
  Checkbox,
  Chip,
  FoodGroupPicture,
  IconButton,
  Input,
  Modal,
  Switch,
} from '@fitpack/ui-web';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import {
  errorLines,
  errorMessage,
  formatDate,
  plural,
  TIER_LABELS,
  toDecimal,
} from '@/lib/catalog';
import { PLAN_KEYS } from '@/lib/plans';
import { SFilters, SItems } from './styles';
import { SGrid, SMuted, SRow, SStack } from '../catalog-layout';

const REMOVE_ICON = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

const ErrorBox = ({ error }: { error: unknown }) =>
  error ? (
    <Alert tone="danger" title={errorMessage(error)}>
      {errorLines(error).join(' ')}
    </Alert>
  ) : null;

/** Saves the returned menu into the cache (every menu mutation returns the whole menu). */
export const useMenuSaver = (menuId: string) => {
  const queryClient = useQueryClient();
  return (menu: TMenuCycleDetail) => {
    queryClient.setQueryData(PLAN_KEYS.menu(menuId), menu);
    void queryClient.invalidateQueries({ queryKey: PLAN_KEYS.menus });
  };
};

// ── Option ────────────────────────────────────────────────────────────────────

/** Name, recipes, portion sizes, supplement and program tags of one option. */
export const OptionModal = ({
  menuId,
  option,
  programs,
  onClose,
}: {
  menuId: string;
  option: TMenuOptionAdmin | null;
  programs: TProgram[];
  onClose: () => void;
}) => {
  const saveMenu = useMenuSaver(menuId);
  const [form, setForm] = useState({
    name: '',
    items: [] as TMenuOptionAdmin['items'],
    tiers: [] as string[],
    supplement: '0',
    programIds: [] as string[],
  });
  useEffect(() => {
    if (!option) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm({
      name: option.name ?? '',
      items: option.items,
      tiers: option.portionTiers,
      supplement: option.priceSupplement.replace(/\.00$/, ''),
      programIds: option.programIds,
    });
  }, [option]);
  const available = (['STANDARD', 'LARGE'] as const).filter((t) =>
    form.items.every((i) => i.tiers.includes(t)),
  );
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PATCH('/v1/admin/menu-options/{id}', {
          params: { path: { id: option!.id } },
          body: {
            name: form.name.trim() || null,
            recipeVersionIds: form.items.map((i) => i.recipeVersionId),
            portionTiers: form.tiers.filter((t) => available.includes(t as 'STANDARD')) as (
              | 'STANDARD'
              | 'LARGE'
            )[],
            priceSupplement: toDecimal(form.supplement) ?? '0',
            programIds: form.programIds,
          },
        }),
      ),
    onSuccess: (menu) => {
      saveMenu(menu);
      onClose();
    },
  });
  const auto = form.items.map((i) => i.recipeName).join(' + ');
  return (
    <Modal
      open={option !== null}
      onClose={onClose}
      size="lg"
      title="Obrok u meniju"
      description="Recepti u jednom obroku služe se zajedno. Više obroka u istoj grupi su alternative koje kupac bira."
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Otkaži
          </Button>
          <Button
            onClick={() => save.mutate()}
            loading={save.isPending}
            disabled={form.items.length === 0 || form.tiers.length === 0}
          >
            Sačuvaj
          </Button>
        </>
      }
    >
      <SStack $gap={4}>
        <ErrorBox error={save.error} />
        <Input
          label="Naziv za kupce (opciono)"
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          placeholder={auto}
          hint="Prazno = nazivi recepata spojeni sa „+“."
          data-autofocus
        />
        <div>
          <SMuted>Recepti u ovom obroku</SMuted>
          <SItems>
            {form.items.map((item) => (
              <li key={item.recipeVersionId}>
                <FoodGroupPicture
                  illustration={item.illustration}
                  svgMarkup={item.svgMarkup}
                  size={28}
                />
                <span style={{ flex: 1 }}>{item.recipeName}</span>
                {form.items.length > 1 && (
                  <IconButton
                    label={`Ukloni ${item.recipeName} iz obroka`}
                    variant="ghost"
                    size="sm"
                    icon={REMOVE_ICON}
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        items: f.items.filter((i) => i.recipeVersionId !== item.recipeVersionId),
                      }))
                    }
                  />
                )}
              </li>
            ))}
          </SItems>
          <SMuted>Novi recept dodajete prevlačenjem na ovaj obrok.</SMuted>
        </div>
        <SGrid $min={200}>
          <div>
            <SMuted>Veličine porcije</SMuted>
            <SRow>
              {(['STANDARD', 'LARGE'] as const).map((t) => (
                <Checkbox
                  key={t}
                  label={TIER_LABELS[t]}
                  checked={form.tiers.includes(t)}
                  disabled={!available.includes(t)}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      tiers: e.target.checked ? [...f.tiers, t] : f.tiers.filter((x) => x !== t),
                    }))
                  }
                />
              ))}
            </SRow>
            {!available.includes('LARGE') && (
              <SMuted>Velika porcija: svaki recept u obroku mora je imati.</SMuted>
            )}
          </div>
          <Input
            label="Doplata"
            endAdornment="RSD"
            inputMode="decimal"
            value={form.supplement}
            onChange={(e) => setForm((f) => ({ ...f, supplement: e.target.value }))}
            hint="0 = uključeno u cenu paketa."
          />
        </SGrid>
        <div>
          <SMuted>Program ishrane (bira se kao podrazumevani obrok kupcima tog programa)</SMuted>
          <SFilters>
            {programs.map((p) => (
              <Chip
                key={p.id}
                type="button"
                selected={form.programIds.includes(p.id)}
                onSelectedChange={(on) =>
                  setForm((f) => ({
                    ...f,
                    programIds: on
                      ? [...f.programIds, p.id]
                      : f.programIds.filter((x) => x !== p.id),
                  }))
                }
              >
                {p.name}
              </Chip>
            ))}
          </SFilters>
          <SMuted>Svi kupci vide sve obroke; oznaka samo bira podrazumevani.</SMuted>
        </div>
      </SStack>
    </Modal>
  );
};

// ── Publish ───────────────────────────────────────────────────────────────────

const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const plusDays = (date: string, n: number) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** Start date (rotation day 1), optional end; then the server checks everything again. */
export const PublishModal = ({
  menu,
  open,
  onClose,
}: {
  menu: TMenuCycleDetail;
  open: boolean;
  onClose: () => void;
}) => {
  const saveMenu = useMenuSaver(menu.id);
  const [startDate, setStartDate] = useState(() => plusDays(localToday(), 1));
  const [repeat, setRepeat] = useState(true);
  const [endDate, setEndDate] = useState('');
  const publish = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/menus/{id}/publish', {
          params: { path: { id: menu.id } },
          body: { startDate, ...(repeat || !endDate ? {} : { endDate }) },
        }),
      ),
    onSuccess: (data) => {
      saveMenu(data);
      onClose();
    },
  });
  const n = menu.lengthDays;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Objavi „${menu.name}“`}
      description="Objavljen meni se više ne menja; izmene idu kroz kopiju."
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Otkaži
          </Button>
          <Button
            onClick={() => publish.mutate()}
            loading={publish.isPending}
            disabled={!startDate || !menu.check.canPublish || (!repeat && !endDate)}
          >
            Objavi meni
          </Button>
        </>
      }
    >
      <SStack $gap={4}>
        <ErrorBox error={publish.error} />
        {!menu.check.canPublish && (
          <Alert tone="danger" title="Meni još ne može da se objavi">
            {menu.check.errors.map((e) => e.message).join(' ')}
          </Alert>
        )}
        <Input
          label="Prvi dan menija (Dan 1)"
          type="date"
          value={startDate}
          min={localToday()}
          onChange={(e) => setStartDate(e.target.value)}
          data-autofocus
        />
        <Switch
          label="Ponavljaj dok ga ne zamenim"
          description={`Posle dana ${n} ponovo kreće Dan 1. Novi meni sa kasnijim početkom automatski završava ovaj.`}
          checked={repeat}
          onChange={(e) => setRepeat(e.target.checked)}
        />
        {!repeat && (
          <Input
            label="Poslednji dan"
            type="date"
            value={endDate}
            min={startDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        )}
        {startDate && (
          <SMuted>
            Dan 1 = {formatDate(startDate)}, Dan {n} = {formatDate(plusDays(startDate, n - 1))}
            {repeat ? `, zatim ponovo Dan 1 (${formatDate(plusDays(startDate, n))})` : ''}. Kuhinja
            radi i vikendom; kupci koji primaju obroke samo radnim danima jednostavno preskaču
            vikend.
          </SMuted>
        )}
        {menu.check.warnings.length > 0 && (
          <Alert tone="warning" title={`Upozorenja (${menu.check.warnings.length})`}>
            {menu.check.warnings
              .slice(0, 5)
              .map((w) => w.message)
              .join(' ')}
            {menu.check.warnings.length > 5 &&
              ` … i još ${menu.check.warnings.length - 5} ${plural(menu.check.warnings.length - 5, 'upozorenje', 'upozorenja', 'upozorenja')}.`}
          </Alert>
        )}
        <SMuted>
          Ako na neki od tih dana kupci već imaju obroke iz prethodnog menija (a rok izbora nije
          prošao): podrazumevani obroci se biraju ponovo iz novog menija, a kupci koji su sami
          birali dobijaju poruku da izaberu opet.
        </SMuted>
      </SStack>
    </Modal>
  );
};

// ── Rename / archive ──────────────────────────────────────────────────────────

export const RenameModal = ({
  menu,
  open,
  onClose,
}: {
  menu: TMenuCycleDetail;
  open: boolean;
  onClose: () => void;
}) => {
  const saveMenu = useMenuSaver(menu.id);
  const [name, setName] = useState(menu.name);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (open) setName(menu.name);
  }, [open, menu.name]);
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PATCH('/v1/admin/menus/{id}', { params: { path: { id: menu.id } }, body: { name } }),
      ),
    onSuccess: (data) => {
      saveMenu(data);
      onClose();
    },
  });
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Naziv menija"
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Otkaži
          </Button>
          <Button
            onClick={() => save.mutate()}
            loading={save.isPending}
            disabled={name.trim().length < 2}
          >
            Sačuvaj
          </Button>
        </>
      }
    >
      <SStack $gap={3}>
        <ErrorBox error={save.error} />
        <Input
          label="Naziv"
          value={name}
          onChange={(e) => setName(e.target.value)}
          data-autofocus
        />
      </SStack>
    </Modal>
  );
};

export const ArchiveModal = ({
  menu,
  open,
  onClose,
}: {
  menu: TMenuCycleDetail;
  open: boolean;
  onClose: () => void;
}) => {
  const saveMenu = useMenuSaver(menu.id);
  const [reason, setReason] = useState('');
  const archive = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/menus/{id}/archive', {
          params: { path: { id: menu.id } },
          body: { reason },
        }),
      ),
    onSuccess: (data) => {
      saveMenu(data);
      onClose();
    },
  });
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      role="alertdialog"
      title={`Arhivirati „${menu.name}“?`}
      description="Od sutra kupci za te dane nemaju meni dok se ne objavi novi. Već zaključani dani ostaju kakvi jesu."
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Otkaži
          </Button>
          <Button
            variant="danger"
            onClick={() => archive.mutate()}
            loading={archive.isPending}
            disabled={reason.trim().length < 3}
          >
            Arhiviraj
          </Button>
        </>
      }
    >
      <SStack $gap={3}>
        <ErrorBox error={archive.error} />
        <Input
          label="Razlog"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          data-autofocus
        />
      </SStack>
    </Modal>
  );
};
