export type Lang = 'en' | 'hi';
export type Level = 'none' | 'watch' | 'high' | 'severe';
export type Bilingual = Record<Lang, string>;

export interface Hour {
  time: string;
  airC: number;
  dewC: number;
  windMs: number;
  cloudPct: number;
  canopyC: number;
}

export interface Action {
  id: string;
  priority: 'high' | 'medium' | 'info';
  by: string | null;
  text: Bilingual;
}

export interface Night {
  date: string;
  level: Level;
  criticalC: number;
  minAirC: number;
  minCanopyC: number;
  minAt: string;
  marginC: number;
  frostType: 'hoar' | 'black' | null;
  window: { start: string; end: string; hours: number } | null;
  sunset: string | null;
  drivers: { avgCloudPct: number; avgWindMs: number; minDewC: number; radiativeGapC: number };
  hours: Hour[];
  actions: Action[];
}

export interface Assessment {
  source: 'open-meteo' | 'simulated';
  scenario: string | null;
  simulated: boolean;
  timezone: string;
  generatedForLocalTime: string;
  location: { lat: number; lon: number };
  crop: string;
  stage: string;
  criticalC: number;
  modelVersion: string;
  nights: Night[];
}

export interface Field {
  id: string;
  name: string;
  place: string;
  lat: number;
  lon: number;
  crop: string;
  stage: string;
  createdAt: string;
}

export interface Alert {
  fieldId: string;
  fieldName: string;
  crop: string;
  stage: string;
  date: string;
  level: Level;
  minAirC: number;
  minCanopyC: number;
  criticalC: number;
  window: Night['window'];
  frostType: Night['frostType'];
  topAction: Bilingual | null;
  simulated: boolean;
  trigger: 'manual' | 'schedule';
  createdAt: string;
}

export interface Crop {
  id: string;
  name: Bilingual;
  stages: { id: string; name: Bilingual; criticalC: number }[];
}

export interface Catalog {
  crops: Crop[];
  scenarios: { id: string; name: Bilingual }[];
  model: Record<string, number | string>;
}

export interface Health {
  ok: boolean;
  mode: 'aws' | 'local-demo' | string;
  store: string;
  modelVersion: string;
}

export interface Place {
  name: string;
  region: string;
  lat: number;
  lon: number;
}

export interface RunSummary {
  checked: number;
  alerts: number;
  failed: number;
}
