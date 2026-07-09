// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export type AttachmentType = 'file' | 'note' | 'url' | 'json';
export interface Attachment {
  id: string;
  type: AttachmentType;
  label: string | null;
  value: string | null;
  active: boolean;
  createdat?: string | null;
  updatedat?: string | null;
}

export interface AttachmentInput {
  type: AttachmentType;
  label?: string;
  value: string;
  active?: boolean;
}

export interface Wartungsfirmen {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    firmenname?: string;
    kontakt_vorname?: string;
    kontakt_nachname?: string;
    telefon?: string;
    email?: string;
    strasse?: string;
    hausnummer?: string;
    plz?: string;
    ort?: string;
    bemerkungen_firma?: string;
  };
}

export interface Medizingeraete {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    bezeichnung?: string;
    seriennummer?: string;
    hersteller?: string;
    raum?: LookupValue;
    raum_sonstiges?: string;
    letzte_pruefung?: string; // Format: YYYY-MM-DD oder ISO String
    naechste_mtk?: string; // Format: YYYY-MM-DD oder ISO String
    naechste_wartung?: string; // Format: YYYY-MM-DD oder ISO String
    art_massnahme?: LookupValue[];
    pruefstatus?: LookupValue;
    wartungsfirma?: string; // applookup -> URL zu 'Wartungsfirmen' Record
    bemerkungen?: string;
    pruefbericht?: string;
  };
}

export const APP_IDS = {
  WARTUNGSFIRMEN: '6a4f453ec3c6faeef8dda3b9',
  MEDIZINGERAETE: '6a4f45402006185f4470e89c',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'medizingeraete': {
    raum: [{ key: "behandlungszimmer_1", label: "Behandlungszimmer 1" }, { key: "behandlungszimmer_2", label: "Behandlungszimmer 2" }, { key: "behandlungszimmer_3", label: "Behandlungszimmer 3" }, { key: "wartezimmer", label: "Wartezimmer" }, { key: "labor", label: "Labor" }, { key: "roentgenraum", label: "Röntgenraum" }, { key: "aufnahme", label: "Aufnahme / Empfang" }, { key: "lager", label: "Lager" }, { key: "sonstiges", label: "Sonstiges" }],
    art_massnahme: [{ key: "mtk", label: "Messtechnische Kontrolle (MTK)" }, { key: "wartung", label: "Wartung" }, { key: "stk", label: "Sicherheitstechnische Kontrolle (STK)" }, { key: "kalibrierung", label: "Kalibrierung" }],
    pruefstatus: [{ key: "aktuell", label: "Aktuell – kein Handlungsbedarf" }, { key: "bald_faellig", label: "Bald fällig – innerhalb von 30 Tagen" }, { key: "ueberfaellig", label: "Überfällig – sofortiger Handlungsbedarf" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'wartungsfirmen': {
    'firmenname': 'string/text',
    'kontakt_vorname': 'string/text',
    'kontakt_nachname': 'string/text',
    'telefon': 'string/tel',
    'email': 'string/email',
    'strasse': 'string/text',
    'hausnummer': 'string/text',
    'plz': 'string/text',
    'ort': 'string/text',
    'bemerkungen_firma': 'string/textarea',
  },
  'medizingeraete': {
    'bezeichnung': 'string/text',
    'seriennummer': 'string/text',
    'hersteller': 'string/text',
    'raum': 'lookup/select',
    'raum_sonstiges': 'string/text',
    'letzte_pruefung': 'date/date',
    'naechste_mtk': 'date/date',
    'naechste_wartung': 'date/date',
    'art_massnahme': 'multiplelookup/checkbox',
    'pruefstatus': 'lookup/select',
    'wartungsfirma': 'applookup/select',
    'bemerkungen': 'string/textarea',
    'pruefbericht': 'file',
  },
};

export const HUB_TOPOLOGY: Record<string, { field: string; entity: string }[]> = {
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateWartungsfirmen = StripLookup<Wartungsfirmen['fields']>;
export type CreateMedizingeraete = StripLookup<Medizingeraete['fields']>;