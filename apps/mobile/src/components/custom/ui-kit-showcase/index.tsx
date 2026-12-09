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
  Switch,
  Textarea,
} from '@fitpack/ui-native';
import { useState } from 'react';
import { DELIVERY_SLOTS, DIET_TAGS, PLAN_OPTIONS, VIEW_OPTIONS } from './data';
import { SRow, SSectionTitle } from './styles';

/** Every native primitive in one scroll, for visual QA on a real phone (development only). */
export const UiKitShowcase = () => {
  const [slot, setSlot] = useState<string | null>(null);
  const [plan, setPlan] = useState<string | null>('day');
  const [tags, setTags] = useState<string[]>(['Visok protein']);
  const [view, setView] = useState<'week' | 'day'>('week');
  const [portions, setPortions] = useState(2);
  const [notify, setNotify] = useState(true);
  const [terms, setTerms] = useState(false);

  return (
    <>
      <Card>
        <SSectionTitle accessibilityRole="header">Dugmad</SSectionTitle>
        <Button label="Poruči plan" fullWidth />
        <SRow>
          <Button label="Sekundarno" variant="secondary" />
          <Button label="Obris" variant="outline" />
        </SRow>
        <SRow>
          <Button label="Tekst" variant="ghost" size="sm" />
          <Button label="Otkaži" variant="danger-soft" size="sm" />
          <Button label="Čuvam…" loading size="sm" />
        </SRow>
        <SRow>
          <IconButton label="Pretraga" icon="search" />
          <IconButton label="Dodaj" icon="plus" variant="primary" />
          <IconButton label="Zatvori" icon="close" variant="outline" />
        </SRow>
      </Card>

      <Card>
        <SSectionTitle accessibilityRole="header">Polja</SSectionTitle>
        <Input label="E-pošta" placeholder="ime@primer.rs" keyboardType="email-address" />
        <Input label="Telefon" startAdornment="+381" placeholder="64 123 4567" />
        <Input label="Težina porcije" endAdornment="g" keyboardType="numeric" defaultValue="350" />
        <PasswordInput label="Lozinka" />
        <Input label="Poštanski broj" error="Unesite 5 cifara." defaultValue="340" />
        <Textarea
          label="Napomena za dostavu"
          maxLength={200}
          placeholder="Ulaz, sprat, interfon…"
        />
        <Select
          label="Termin dostave"
          options={DELIVERY_SLOTS}
          value={slot}
          onChange={setSlot}
          hint="Dvočasovni prozor"
        />
      </Card>

      <Card>
        <SSectionTitle accessibilityRole="header">Izbor</SSectionTitle>
        <RadioGroup
          legend="Plan"
          variant="cards"
          options={PLAN_OPTIONS}
          value={plan}
          onChange={setPlan}
        />
        <SRow>
          {DIET_TAGS.map((tag) => (
            <Chip
              key={tag}
              label={tag}
              selected={tags.includes(tag)}
              onSelectedChange={(on) =>
                setTags((current) => (on ? [...current, tag] : current.filter((t) => t !== tag)))
              }
            />
          ))}
        </SRow>
        <SegmentedControl legend="Prikaz" options={VIEW_OPTIONS} value={view} onChange={setView} />
        <QuantityStepper
          label="Broj porcija"
          value={portions}
          onChange={setPortions}
          min={1}
          max={6}
          unit="porcije"
        />
        <Switch
          label="Obaveštenja o dostavi"
          description="Javljamo kad vozač krene"
          value={notify}
          onValueChange={setNotify}
        />
        <Checkbox label="Prihvatam uslove korišćenja" checked={terms} onChange={setTerms} />
      </Card>

      <Card>
        <SSectionTitle accessibilityRole="header">Prikaz</SSectionTitle>
        <SRow>
          <Avatar name="Demo Kupac" />
          <Badge label="Aktivan" tone="success" />
          <Badge label="Novo" tone="highlight" />
          <Badge label="Visok protein" tone="accent" />
        </SRow>
        <ProgressBar label="Proteini" value={96} max={120} valueText="96 / 120 g" />
        <ProgressBar
          label="Ugljeni hidrati"
          value={140}
          max={220}
          valueText="140 / 220 g"
          tone="highlight"
        />
        <Alert
          tone="info"
          title="Primer obaveštenja"
          message="Izmene su moguće do 20:00 dan ranije."
        />
      </Card>
    </>
  );
};
