'use client';

import { useTheme } from '@emotion/react';
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  Checkbox,
  Chip,
  IconButton,
  Input,
  PasswordInput,
  ProgressBar,
  QuantityStepper,
  RadioGroup,
  SegmentedControl,
  Select,
  Skeleton,
  Spinner,
  Switch,
  Textarea,
  ThemeModeSwitch,
} from '@fitpack/ui-web';
import { useState } from 'react';
import { DELIVERY_SLOTS, DIET_TAGS, ICONS, PLAN_OPTIONS, VIEW_OPTIONS } from './data';
import {
  SGrid,
  SGrow,
  SHeader,
  SIcon,
  SPage,
  SRow,
  SSection,
  SSwatch,
  SSwatches,
  STypeScale,
} from './styles';

const Icon = ({ d }: { d: string }) => (
  <SIcon viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </SIcon>
);

/** Every web primitive on one page for visual QA in light and dark mode (development only). */
export const UiKitShowcase = () => {
  const theme = useTheme();
  const [tags, setTags] = useState<string[]>(['Visok protein']);
  const [view, setView] = useState<(typeof VIEW_OPTIONS)[number]['value']>('week');
  const [portions, setPortions] = useState(2);

  const swatches = [
    { name: 'accent.brand', color: theme.colors.accent.brand, text: theme.colors.text.primary },
    { name: 'accent.solid', color: theme.colors.accent.solid, text: theme.colors.accent.onSolid },
    { name: 'accent.strong', color: theme.colors.accent.strong, text: theme.colors.text.inverse },
    { name: 'accent.soft', color: theme.colors.accent.soft, text: theme.colors.accent.onSoft },
    {
      name: 'highlight',
      color: theme.colors.highlight.solid,
      text: theme.colors.highlight.onSolid,
    },
    { name: 'background', color: theme.colors.background, text: theme.colors.text.primary },
    { name: 'surface.2', color: theme.colors.surface.secondary, text: theme.colors.text.primary },
  ];

  return (
    <SPage id="main">
      <SHeader>
        <div>
          <h1>UI komponente</h1>
          <p>Razvojni pregled svih osnovnih elemenata. Sadržaj je primer.</p>
        </div>
        <ThemeModeSwitch />
      </SHeader>

      <Card as="section" padding="lg">
        <SSection>
          <h2>Boje i tipografija</h2>
          <SSwatches>
            {swatches.map((s) => (
              <SSwatch key={s.name} $color={s.color} $text={s.text}>
                {s.name}
              </SSwatch>
            ))}
          </SSwatches>
          <STypeScale>
            <span className="display">Sveže, svaki dan.</span>
            <h3>Poppins naslov · 600</h3>
            <p>DM Sans za tekst: čitljiv i na malom ekranu. Čćšžđ ČĆŠŽĐ.</p>
            <span className="mono">M PLUS U · 520 kcal · 42 g proteina · 1.290,00 RSD</span>
          </STypeScale>
        </SSection>
      </Card>

      <SGrid>
        <Card as="section" padding="lg">
          <SSection>
            <h2>Dugmad</h2>
            <SRow>
              <Button size="lg" endIcon={<Icon d={ICONS.arrow} />}>
                Poruči plan
              </Button>
              <Button>Primarno</Button>
            </SRow>
            <SRow>
              <Button variant="secondary">Sekundarno</Button>
              <Button variant="outline">Obris</Button>
              <Button variant="ghost">Tekst</Button>
            </SRow>
            <SRow>
              <Button size="sm" variant="danger-soft">
                Otkaži
              </Button>
              <Button size="sm" variant="danger">
                Obriši
              </Button>
              <Button size="sm" loading loadingLabel="Čuvam…">
                Sačuvaj
              </Button>
              <Button size="sm" disabled>
                Onemogućeno
              </Button>
            </SRow>
            <SRow>
              <IconButton label="Pretraga" icon={<Icon d={ICONS.search} />} />
              <IconButton label="Dodaj" variant="primary" icon={<Icon d={ICONS.plus} />} />
              <IconButton label="Omiljeno" variant="outline" icon={<Icon d={ICONS.heart} />} />
              <IconButton label="Dodaj malo" size="sm" icon={<Icon d={ICONS.plus} />} />
            </SRow>
          </SSection>
        </Card>

        <Card as="section" padding="lg">
          <SSection>
            <h2>Polja</h2>
            <Input label="E-pošta" type="email" placeholder="ime@primer.rs" />
            <Input
              label="Pretraga jela"
              hideLabel
              placeholder="Pretražite jela…"
              startAdornment={<Icon d={ICONS.search} />}
            />
            <Input label="Telefon" startAdornment="+381" placeholder="64 123 4567" />
            <Input label="Težina porcije" endAdornment="g" defaultValue="350" inputMode="numeric" />
            <PasswordInput label="Lozinka" hint="Najmanje 10 znakova." />
            <Input label="Poštanski broj" defaultValue="340" error="Unesite 5 cifara." />
            <Input label="Grad" defaultValue="Kragujevac" disabled />
          </SSection>
        </Card>

        <Card as="section" padding="lg">
          <SSection>
            <h2>Izbor</h2>
            <Select
              label="Termin dostave"
              placeholder="Izaberite termin"
              options={DELIVERY_SLOTS}
              hint="Dvočasovni prozor dostave."
            />
            <Textarea label="Napomena za dostavu" maxLength={200} placeholder="Ulaz, sprat…" />
            <SRow>
              {DIET_TAGS.map((tag) => (
                <Chip
                  key={tag}
                  selected={tags.includes(tag)}
                  onSelectedChange={(on) =>
                    setTags((current) =>
                      on ? [...current, tag] : current.filter((t) => t !== tag),
                    )
                  }
                >
                  {tag}
                </Chip>
              ))}
            </SRow>
            <SegmentedControl
              legend="Prikaz"
              options={VIEW_OPTIONS}
              value={view}
              onChange={setView}
            />
          </SSection>
        </Card>

        <Card as="section" padding="lg">
          <SSection>
            <h2>Opcije</h2>
            <RadioGroup legend="Plan" variant="cards" options={PLAN_OPTIONS} defaultValue="day" />
            <RadioGroup
              legend="Način plaćanja"
              options={[
                { value: 'card', label: 'Platna kartica' },
                { value: 'cash', label: 'Pouzećem' },
              ]}
              defaultValue="card"
            />
            <Switch
              label="Obaveštenja o dostavi"
              description="Javljamo kad vozač krene."
              defaultChecked
            />
            <Checkbox label="Prihvatam uslove korišćenja" />
            <QuantityStepper
              label="Broj porcija"
              value={portions}
              onChange={setPortions}
              min={1}
              max={6}
              unit="porcije"
            />
          </SSection>
        </Card>

        <Card as="section" padding="lg">
          <SSection>
            <h2>Prikaz podataka</h2>
            <SRow>
              <Avatar name="Demo Kupac" />
              <Avatar name="Ana Marković" size="lg" />
              <Badge tone="success">Aktivan</Badge>
              <Badge tone="highlight">Novo</Badge>
              <Badge tone="accent">Visok protein</Badge>
              <Badge tone="warning">Rok sutra</Badge>
              <Badge>Neutralno</Badge>
            </SRow>
            <ProgressBar label="Proteini" value={96} max={120} valueText="96 / 120 g" />
            <ProgressBar
              label="Ugljeni hidrati"
              value={140}
              max={220}
              valueText="140 / 220 g"
              tone="highlight"
            />
            <ProgressBar label="Masti" value={48} max={70} valueText="48 / 70 g" tone="info" />
          </SSection>
        </Card>

        <Card as="section" padding="lg">
          <SSection>
            <h2>Stanja</h2>
            <Alert tone="info" title="Izmena moguća do 20:00">
              Obrok za sutra možete promeniti još danas.
            </Alert>
            <Alert tone="success" title="Adresa je u zoni dostave" />
            <Alert tone="danger" title="Plaćanje nije uspelo">
              Pokušajte ponovo ili izaberite drugi način.
            </Alert>
            <SRow>
              <Spinner />
              <Skeleton shape="circle" width={40} height={40} />
              <SGrow>
                <Skeleton />
                <Skeleton width="60%" />
              </SGrow>
            </SRow>
            <Skeleton shape="block" height={96} />
          </SSection>
        </Card>
      </SGrid>
    </SPage>
  );
};
