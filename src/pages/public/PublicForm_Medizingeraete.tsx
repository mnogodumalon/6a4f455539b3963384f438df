import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { DatePicker } from '@/components/DatePicker';
import { lookupKey, lookupKeys } from '@/lib/formatters';

// Empty PROXY_BASE → relative URLs (dashboard and form-proxy share the domain).
const PROXY_BASE = '';
const APP_ID = '6a4f45402006185f4470e89c';
const SUBMIT_PATH = `/rest/apps/${APP_ID}/records`;
const ALTCHA_SCRIPT_SRC = 'https://cdn.jsdelivr.net/npm/altcha/dist/altcha.min.js';

async function submitPublicForm(fields: Record<string, unknown>, captchaToken: string) {
  const res = await fetch(`${PROXY_BASE}/api${SUBMIT_PATH}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Captcha-Token': captchaToken,
    },
    body: JSON.stringify({ fields }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(err || 'Submission failed');
  }
  return res.json();
}


function cleanFields(fields: Record<string, unknown>): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value == null) continue;
    if (typeof value === 'object' && !Array.isArray(value) && 'key' in (value as any)) {
      cleaned[key] = (value as any).key;
    } else if (Array.isArray(value)) {
      cleaned[key] = value.map(item =>
        typeof item === 'object' && item !== null && 'key' in item ? item.key : item
      );
    } else {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

export default function PublicFormMedizingeraete() {
  const [fields, setFields] = useState<Record<string, any>>({});
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const captchaRef = useRef<HTMLElement | null>(null);

  // Load the ALTCHA web component script once per page.
  useEffect(() => {
    if (document.querySelector(`script[src="${ALTCHA_SCRIPT_SRC}"]`)) return;
    const s = document.createElement('script');
    s.src = ALTCHA_SCRIPT_SRC;
    s.defer = true;
    document.head.appendChild(s);
  }, []);

  useEffect(() => {
    const hash = window.location.hash;
    const qIdx = hash.indexOf('?');
    if (qIdx === -1) return;
    const params = new URLSearchParams(hash.slice(qIdx + 1));
    const prefill: Record<string, any> = {};
    params.forEach((value, key) => { prefill[key] = value; });
    if (Object.keys(prefill).length) setFields(prev => ({ ...prefill, ...prev }));
  }, []);

  function readCaptchaToken(): string | null {
    const el = captchaRef.current as any;
    if (!el) return null;
    return el.value || el.getAttribute('value') || null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const token = readCaptchaToken();
    if (!token) {
      setError('Bitte warte auf die Spam-Prüfung und versuche es erneut.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await submitPublicForm(cleanFields(fields), token);
      setSubmitted(true);
    } catch (err: any) {
      setError(err.message || 'Etwas ist schiefgelaufen. Bitte versuche es erneut.');
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="text-center space-y-4 max-w-md">
          <div className="h-16 w-16 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
            <svg className="h-8 w-8 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-xl font-bold">Vielen Dank!</h2>
          <p className="text-muted-foreground">Deine Eingabe wurde erfolgreich übermittelt.</p>
          <Button variant="outline" className="mt-4" onClick={() => { setSubmitted(false); setFields({}); }}>
            Weitere Eingabe
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-foreground">Medizingeräte — Formular</h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 bg-card rounded-xl border border-border p-6 shadow-md">
          <div className="space-y-2">
            <Label htmlFor="bezeichnung">Gerätebezeichnung *</Label>
            <Input
              id="bezeichnung"
              placeholder=""
              value={fields.bezeichnung ?? ''}
              onChange={e => setFields(f => ({ ...f, bezeichnung: e.target.value }))}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="seriennummer">Seriennummer *</Label>
            <Input
              id="seriennummer"
              placeholder=""
              value={fields.seriennummer ?? ''}
              onChange={e => setFields(f => ({ ...f, seriennummer: e.target.value }))}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="hersteller">Hersteller</Label>
            <Input
              id="hersteller"
              placeholder=""
              value={fields.hersteller ?? ''}
              onChange={e => setFields(f => ({ ...f, hersteller: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="raum">Raum / Standort *</Label>
            <Select
              value={lookupKey(fields.raum) ?? ''}
              onValueChange={v => setFields(f => ({ ...f, raum: v === 'none' ? undefined : v as any }))}
            >
              <SelectTrigger id="raum" className="max-sm:h-11"><SelectValue placeholder="" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                <SelectItem value="behandlungszimmer_1">Behandlungszimmer 1</SelectItem>
                <SelectItem value="behandlungszimmer_2">Behandlungszimmer 2</SelectItem>
                <SelectItem value="behandlungszimmer_3">Behandlungszimmer 3</SelectItem>
                <SelectItem value="wartezimmer">Wartezimmer</SelectItem>
                <SelectItem value="labor">Labor</SelectItem>
                <SelectItem value="roentgenraum">Röntgenraum</SelectItem>
                <SelectItem value="aufnahme">Aufnahme / Empfang</SelectItem>
                <SelectItem value="lager">Lager</SelectItem>
                <SelectItem value="sonstiges">Sonstiges</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="raum_sonstiges">Raum / Standort (Sonstiges)</Label>
            <Input
              id="raum_sonstiges"
              placeholder=""
              value={fields.raum_sonstiges ?? ''}
              onChange={e => setFields(f => ({ ...f, raum_sonstiges: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="letzte_pruefung">Datum der letzten Prüfung</Label>
            <DatePicker
              id="letzte_pruefung"
              placeholder=""
              mode="date"
              value={fields.letzte_pruefung ?? null}
              onChange={v => setFields(f => ({ ...f, letzte_pruefung: v ?? undefined }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="naechste_mtk">Nächste messtechnische Kontrolle (MTK)</Label>
            <DatePicker
              id="naechste_mtk"
              placeholder=""
              mode="date"
              value={fields.naechste_mtk ?? null}
              onChange={v => setFields(f => ({ ...f, naechste_mtk: v ?? undefined }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="naechste_wartung">Nächste Wartung</Label>
            <DatePicker
              id="naechste_wartung"
              placeholder=""
              mode="date"
              value={fields.naechste_wartung ?? null}
              onChange={v => setFields(f => ({ ...f, naechste_wartung: v ?? undefined }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="art_massnahme">Art der fälligen Maßnahme</Label>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="art_massnahme_mtk"
                  checked={lookupKeys(fields.art_massnahme).includes('mtk')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.art_massnahme);
                      const next = checked ? [...current, 'mtk'] : current.filter(k => k !== 'mtk');
                      return { ...f, art_massnahme: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="art_massnahme_mtk" className="font-normal">Messtechnische Kontrolle (MTK)</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="art_massnahme_wartung"
                  checked={lookupKeys(fields.art_massnahme).includes('wartung')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.art_massnahme);
                      const next = checked ? [...current, 'wartung'] : current.filter(k => k !== 'wartung');
                      return { ...f, art_massnahme: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="art_massnahme_wartung" className="font-normal">Wartung</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="art_massnahme_stk"
                  checked={lookupKeys(fields.art_massnahme).includes('stk')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.art_massnahme);
                      const next = checked ? [...current, 'stk'] : current.filter(k => k !== 'stk');
                      return { ...f, art_massnahme: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="art_massnahme_stk" className="font-normal">Sicherheitstechnische Kontrolle (STK)</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="art_massnahme_kalibrierung"
                  checked={lookupKeys(fields.art_massnahme).includes('kalibrierung')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.art_massnahme);
                      const next = checked ? [...current, 'kalibrierung'] : current.filter(k => k !== 'kalibrierung');
                      return { ...f, art_massnahme: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="art_massnahme_kalibrierung" className="font-normal">Kalibrierung</Label>
              </div>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="pruefstatus">Prüfstatus</Label>
            <div role="radiogroup" className="flex flex-wrap gap-1.5">
              <button
                type="button"
                role="radio"
                aria-checked={lookupKey(fields.pruefstatus) === 'aktuell'}
                onClick={() => setFields(f => ({ ...f, pruefstatus: (lookupKey(f.pruefstatus) === 'aktuell' ? undefined : 'aktuell') as any }))}
                className={`inline-flex items-center justify-center min-h-9 max-sm:min-h-11 max-sm:px-4 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                  lookupKey(fields.pruefstatus) === 'aktuell'
                    ? 'bg-foreground text-background border-foreground'
                    : 'bg-background text-foreground border-input hover:bg-accent'
                }`}
              >
                Aktuell – kein Handlungsbedarf
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={lookupKey(fields.pruefstatus) === 'bald_faellig'}
                onClick={() => setFields(f => ({ ...f, pruefstatus: (lookupKey(f.pruefstatus) === 'bald_faellig' ? undefined : 'bald_faellig') as any }))}
                className={`inline-flex items-center justify-center min-h-9 max-sm:min-h-11 max-sm:px-4 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                  lookupKey(fields.pruefstatus) === 'bald_faellig'
                    ? 'bg-foreground text-background border-foreground'
                    : 'bg-background text-foreground border-input hover:bg-accent'
                }`}
              >
                Bald fällig – innerhalb von 30 Tagen
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={lookupKey(fields.pruefstatus) === 'ueberfaellig'}
                onClick={() => setFields(f => ({ ...f, pruefstatus: (lookupKey(f.pruefstatus) === 'ueberfaellig' ? undefined : 'ueberfaellig') as any }))}
                className={`inline-flex items-center justify-center min-h-9 max-sm:min-h-11 max-sm:px-4 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                  lookupKey(fields.pruefstatus) === 'ueberfaellig'
                    ? 'bg-foreground text-background border-foreground'
                    : 'bg-background text-foreground border-input hover:bg-accent'
                }`}
              >
                Überfällig – sofortiger Handlungsbedarf
              </button>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="bemerkungen">Bemerkungen</Label>
            <Textarea
              id="bemerkungen"
              placeholder=""
              value={fields.bemerkungen ?? ''}
              onChange={e => setFields(f => ({ ...f, bemerkungen: e.target.value }))}
              rows={3}
            />
          </div>

          <altcha-widget
            ref={captchaRef as any}
            challengeurl={`${PROXY_BASE}/api/_challenge?path=${encodeURIComponent(SUBMIT_PATH)}`}
            auto="onsubmit"
            hidefooter
          />

          {error && (
            <div className="text-sm text-destructive bg-destructive/10 rounded-lg p-3">
              {error}
            </div>
          )}

          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? 'Wird gesendet...' : 'Absenden'}
          </Button>
        </form>

        <p className="text-xs text-muted-foreground text-center mt-4">
          Powered by Klar
        </p>
      </div>
    </div>
  );
}
