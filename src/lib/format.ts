export function formatUsdCompact(value: number): string {
  if (!Number.isFinite(value)) return "$0";
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";

  if (abs >= 1e12) {
    return `${sign}$${(abs / 1e12).toFixed(2)} T`;
  }
  if (abs >= 1e9) {
    const digits = abs >= 100e9 ? 1 : 2;
    return `${sign}$${(abs / 1e9).toFixed(digits)} B`;
  }
  if (abs >= 1e6) {
    return `${sign}$${(abs / 1e6).toFixed(1)} M`;
  }
  if (abs >= 1e3) {
    return `${sign}$${(abs / 1e3).toFixed(1)} K`;
  }
  return `${sign}$${abs.toFixed(0)}`;
}

export function formatUsdExact(value: number): string {
  if (!Number.isFinite(value)) return "$0";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value >= 1e6 ? 0 : 2,
  }).format(value);
}

export function formatPriceUsd(value: number | null): string {
  if (value === null || !Number.isFinite(value) || value <= 0) return "Privada";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatPercent(value: number, signed = false): string {
  if (!Number.isFinite(value)) return "0.0%";
  const prefix = signed && value > 0 ? "+" : "";
  return `${prefix}${value.toFixed(1)}%`;
}

export function formatRank(rank: number | null): string {
  if (rank === null || !Number.isFinite(rank) || rank <= 0) return "—";
  return `#${Math.floor(rank).toLocaleString("pt-BR")}`;
}

const COUNTRY_PT: Record<string, string> = {
  "United States": "Estados Unidos",
  "Saudi Arabia": "Arábia Saudita",
  Taiwan: "Taiwan",
  China: "China",
  "United Kingdom": "Reino Unido",
  France: "França",
  Germany: "Alemanha",
  Japan: "Japão",
  "South Korea": "Coreia do Sul",
  Switzerland: "Suíça",
  Netherlands: "Países Baixos",
  Denmark: "Dinamarca",
  India: "Índia",
  Brazil: "Brasil",
  Canada: "Canadá",
  Australia: "Austrália",
  Ireland: "Irlanda",
  Spain: "Espanha",
  Italy: "Itália",
  Sweden: "Suécia",
  Norway: "Noruega",
  Singapore: "Singapura",
  "Hong Kong": "Hong Kong",
  Mexico: "México",
  Argentina: "Argentina",
  "United Arab Emirates": "Emirados Árabes",
  Global: "Global",
};

export function translateCountry(country: string): string {
  return COUNTRY_PT[country] ?? country;
}

const COUNTRY_CODE: Record<string, string> = {
  "United States": "US",
  "Saudi Arabia": "SA",
  Taiwan: "TW",
  China: "CN",
  "United Kingdom": "UK",
  France: "FR",
  Germany: "DE",
  Japan: "JP",
  "South Korea": "KR",
  Switzerland: "CH",
  Netherlands: "NL",
  Denmark: "DK",
  India: "IN",
  Brazil: "BR",
  Canada: "CA",
  Australia: "AU",
  Ireland: "IE",
  Spain: "ES",
  Italy: "IT",
  Sweden: "SE",
  Norway: "NO",
  Singapore: "SG",
  "Hong Kong": "HK",
  Mexico: "MX",
  Argentina: "AR",
  "United Arab Emirates": "AE",
  Global: "GL",
};

export function countryBadgeCode(country: string): string {
  if (COUNTRY_CODE[country]) return COUNTRY_CODE[country];
  const cleaned = country.replace(/[^a-zA-Z]/g, "").toUpperCase();
  return cleaned.slice(0, 2) || "GL";
}
