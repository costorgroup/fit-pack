'use client';

import { unwrap } from '@fitpack/api-client';
import { Alert, Badge, Card, Skeleton, Table } from '@fitpack/ui-web';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import {
  CATALOG_KEYS,
  errorMessage,
  formatQty,
  formatRsd,
  ISSUE_LABELS,
  TIER_LABELS,
  UNIT_LABELS,
} from '@/lib/catalog';
import { SBigNumber, SMuted, SNum, SSectionHeader, SSectionTitle, SStack } from '../catalog-layout';
import { SAllergenRow, SIssueList, SPortionCost, SPortionGrid } from './styles';
import type { TRecipeAnalysisPanelProps } from './types';

const rsd4 = new Intl.NumberFormat('sr-RS', { minimumFractionDigits: 2, maximumFractionDigits: 4 });

export const RecipeAnalysisPanel = ({ version, stale }: TRecipeAnalysisPanelProps) => {
  const analysis = useQuery({
    queryKey: CATALOG_KEYS.analysis(version.id),
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/recipe-versions/{id}/analysis', {
          params: { path: { id: version.id } },
        }),
      ),
  });
  const allergens = useQuery({
    queryKey: CATALOG_KEYS.allergens,
    queryFn: () => unwrap(api.GET('/v1/admin/allergens')),
    staleTime: Infinity,
  });
  const label = (code: string) => allergens.data?.find((a) => a.code === code)?.label ?? code;

  if (analysis.isError) return <Alert tone="danger">{errorMessage(analysis.error)}</Alert>;
  if (!analysis.data) return <Skeleton shape="block" height={320} />;
  const a = analysis.data;
  const snapshotFor = (tier: string) => version.costSnapshots.find((s) => s.tier === tier);
  const portionsWithNutrition = a.portions.filter((p) => p.nutrition.length > 0);

  return (
    <SStack $gap={5} aria-busy={analysis.isFetching}>
      {stale && (
        <Alert tone="warning" title="Nesačuvane izmene">
          Analiza prikazuje poslednju sačuvanu verziju.
        </Alert>
      )}

      <Card as="section" padding="lg" aria-labelledby="cost-title">
        <SSectionHeader>
          <div>
            <SSectionTitle id="cost-title">Trošak materijala</SSectionTitle>
            <p>
              Namirnice + ambalaža, bez PDV-a, po današnjim cenama. Rad i režija dolaze sa
              cenovnikom.
            </p>
          </div>
          {a.costComplete ? (
            <Badge tone="success">Potpun</Badge>
          ) : (
            <Badge tone="warning">Nepotpun</Badge>
          )}
        </SSectionHeader>
        <SStack $gap={4}>
          <SPortionGrid>
            {a.portions.map((p) => {
              const snap = snapshotFor(p.tier);
              return (
                <SPortionCost key={p.portionId}>
                  <SMuted>
                    {TIER_LABELS[p.tier]} porcija · ×{Number(p.multiplier)}
                  </SMuted>
                  <SBigNumber>{formatRsd(p.materialCost)}</SBigNumber>
                  <SMuted>
                    hrana {formatRsd(p.foodCost)} · ambalaža {formatRsd(p.packagingCost)}
                  </SMuted>
                  {snap && (
                    <SMuted>
                      Odobreno: <SNum>{formatRsd(snap.materialCost)}</SNum>
                      {p.materialCost && p.materialCost !== snap.materialCost && (
                        <Badge
                          tone={
                            Number(p.materialCost) > Number(snap.materialCost)
                              ? 'warning'
                              : 'success'
                          }
                        >
                          {Number(p.materialCost) > Number(snap.materialCost)
                            ? 'skuplje danas'
                            : 'jeftinije danas'}
                        </Badge>
                      )}
                    </SMuted>
                  )}
                </SPortionCost>
              );
            })}
          </SPortionGrid>
          {a.issues.length > 0 && (
            <Alert tone="warning" title="Šta nedostaje">
              <SIssueList>
                {a.issues.map((issue, i) => (
                  <li key={i}>
                    <strong>
                      {issue.ingredient ??
                        issue.recipe ??
                        issue.packaging ??
                        (issue.portionTier
                          ? TIER_LABELS[issue.portionTier as keyof typeof TIER_LABELS]
                          : '')}
                    </strong>
                    {': '}
                    {ISSUE_LABELS[issue.code] ?? issue.code}
                  </li>
                ))}
              </SIssueList>
            </Alert>
          )}
          <Table caption="Trošak po stavci (cela tura)" showCaption>
            <thead>
              <tr>
                <th scope="col">Stavka</th>
                <th scope="col">Količina</th>
                <th scope="col">Nabavka</th>
                <th scope="col">Iznos</th>
              </tr>
            </thead>
            <tbody>
              {a.lines.map((l) => (
                <tr key={l.lineId}>
                  <td>
                    {l.name}
                    {l.supplierName && (
                      <>
                        <br />
                        <SMuted>{l.supplierName}</SMuted>
                      </>
                    )}
                  </td>
                  <td>
                    <SNum>{formatQty(l.quantity, l.unit)}</SNum>
                    {l.edibleYield && l.edibleYield !== '1' && (
                      <>
                        <br />
                        <SMuted>iskor. {Number(l.edibleYield)}</SMuted>
                      </>
                    )}
                  </td>
                  <td>
                    <SNum>{formatQty(l.purchasedQuantity, l.canonicalUnit)}</SNum>
                  </td>
                  <td>
                    <SNum>{l.cost ? `${rsd4.format(Number(l.cost))} RSD` : '—'}</SNum>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <SMuted>
            Tura: <SNum>{formatRsd(a.batchFoodCost)}</SNum> za {a.plannedServingCount} standardnih
            porcija · gotova težina <SNum>{formatQty(a.finishedWeightGrams, 'G')}</SNum>
          </SMuted>
        </SStack>
      </Card>

      <Card as="section" padding="lg" aria-labelledby="allergen-title">
        <SSectionHeader>
          <SSectionTitle id="allergen-title">Alergeni</SSectionTitle>
          <SMuted>uključuje pod-recepte i opcione stavke</SMuted>
        </SSectionHeader>
        <SStack $gap={3}>
          {a.allergens.unreviewed.length > 0 && (
            <Alert tone="warning" title="Alergeni nisu provereni">
              Ove namirnice još nemaju proverene alergene, pa lista ispod možda nije potpuna:{' '}
              <strong>{a.allergens.unreviewed.join(', ')}</strong>. Odobrenje je zaključano dok ih
              neko ne proveri u Namirnicama.
            </Alert>
          )}
          {(
            [
              ['Sadrži', a.allergens.contains, 'danger'],
              ['Može sadržati', a.allergens.mayContain, 'warning'],
              ['Unakrsni kontakt', a.allergens.crossContact, 'neutral'],
            ] as const
          ).map(([title, codes, tone]) => (
            <SAllergenRow key={title}>
              <span>{title}</span>
              {codes.length === 0 ? (
                <SMuted>—</SMuted>
              ) : (
                codes.map((code) => (
                  <Badge
                    key={code}
                    tone={tone}
                    title={`Iz: ${(a.allergens.sources[code] ?? []).join(', ')}`}
                  >
                    {label(code)}
                  </Badge>
                ))
              )}
            </SAllergenRow>
          ))}
          <SMuted>
            Zajednička kuhinja ne može garantovati odsustvo alergena; prikaz kupcima prati pravila
            iz Faze 3.
          </SMuted>
        </SStack>
      </Card>

      <Card as="section" padding="lg" aria-labelledby="nutrition-title">
        <SSectionHeader>
          <SSectionTitle id="nutrition-title">Nutritivne vrednosti</SSectionTitle>
          <SStack $gap={3}>
            {a.nutritionIsEstimate && <Badge tone="warning">Procena</Badge>}
            {!a.nutritionComplete && <Badge tone="danger">Nepotpuno</Badge>}
          </SStack>
        </SSectionHeader>
        {portionsWithNutrition.length === 0 ? (
          <SMuted>Nema podataka.</SMuted>
        ) : (
          <Table caption="Nutritivne vrednosti po porciji">
            <thead>
              <tr>
                <th scope="col">Nutrijent</th>
                {portionsWithNutrition.map((p) => (
                  <th key={p.portionId} scope="col">
                    {TIER_LABELS[p.tier]}
                  </th>
                ))}
                <th scope="col">na 100 g</th>
              </tr>
            </thead>
            <tbody>
              {portionsWithNutrition[0]!.nutrition.map((n) => (
                <tr key={n.code}>
                  <td>{n.label}</td>
                  {portionsWithNutrition.map((p) => (
                    <td key={p.portionId}>
                      <SNum>
                        {p.nutrition.find((x) => x.code === n.code)?.amount ?? '—'} {n.unit}
                      </SNum>
                    </td>
                  ))}
                  <td>
                    <SNum>
                      {a.per100g.find((x) => x.code === n.code)?.amount ?? '—'} {n.unit}
                    </SNum>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      <SMuted>
        Jedinice: {Object.values(UNIT_LABELS).join(', ')} · obračun{' '}
        {new Date(a.asOf).toLocaleString('sr-Latn-RS')}
      </SMuted>
    </SStack>
  );
};
