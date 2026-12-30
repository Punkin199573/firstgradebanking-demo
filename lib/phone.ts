export type PhoneCountry = {
  iso: string;
  name: string;
  dialCode: string;
};

export const defaultPhoneCountryIso = "US";

export const phoneCountries: PhoneCountry[] = [
  { iso: "US", name: "US / Canada", dialCode: "+1" },
  { iso: "GB", name: "United Kingdom", dialCode: "+44" },
  { iso: "AU", name: "Australia", dialCode: "+61" },
  { iso: "DE", name: "Germany", dialCode: "+49" },
  { iso: "FR", name: "France", dialCode: "+33" },
  { iso: "ES", name: "Spain", dialCode: "+34" },
  { iso: "IT", name: "Italy", dialCode: "+39" },
  { iso: "NL", name: "Netherlands", dialCode: "+31" },
  { iso: "IE", name: "Ireland", dialCode: "+353" },
  { iso: "NG", name: "Nigeria", dialCode: "+234" },
  { iso: "GH", name: "Ghana", dialCode: "+233" },
  { iso: "KE", name: "Kenya", dialCode: "+254" },
  { iso: "ZA", name: "South Africa", dialCode: "+27" },
  { iso: "IN", name: "India", dialCode: "+91" },
  { iso: "PK", name: "Pakistan", dialCode: "+92" },
  { iso: "AE", name: "United Arab Emirates", dialCode: "+971" },
  { iso: "SA", name: "Saudi Arabia", dialCode: "+966" },
  { iso: "SG", name: "Singapore", dialCode: "+65" },
  { iso: "JP", name: "Japan", dialCode: "+81" },
  { iso: "BR", name: "Brazil", dialCode: "+55" },
  { iso: "MX", name: "Mexico", dialCode: "+52" },
];

const byLongestDialCode = [...phoneCountries].sort(
  (a, b) => b.dialCode.length - a.dialCode.length
);

export function getPhoneCountry(iso: string): PhoneCountry {
  return phoneCountries.find((country) => country.iso === iso) ?? phoneCountries[0];
}

export function maxNationalDigits(iso: string): number {
  return iso === "US" ? 10 : 12;
}

export function parsePhoneNumber(value: string): {
  iso: string;
  dialCode: string;
  nationalDigits: string;
} {
  const trimmed = (value ?? "").trim();
  const fallback = getPhoneCountry(defaultPhoneCountryIso);
  if (!trimmed) {
    return { iso: fallback.iso, dialCode: fallback.dialCode, nationalDigits: "" };
  }

  const withPlus = trimmed.startsWith("+") ? trimmed : `+${trimmed}`;
  const match = byLongestDialCode.find((country) =>
    withPlus.startsWith(country.dialCode)
  );

  if (!match) {
    return {
      iso: fallback.iso,
      dialCode: fallback.dialCode,
      nationalDigits: withPlus
        .replace(/\D/g, "")
        .slice(0, maxNationalDigits(fallback.iso)),
    };
  }

  return {
    iso: match.iso,
    dialCode: match.dialCode,
    nationalDigits: withPlus
      .slice(match.dialCode.length)
      .replace(/\D/g, "")
      .slice(0, maxNationalDigits(match.iso)),
  };
}

export function formatNationalDigits(nationalDigits: string, iso: string): string {
  const digits = nationalDigits
    .replace(/\D/g, "")
    .slice(0, maxNationalDigits(iso));

  if (!digits) return "";

  if (iso === "US") {
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }

  if (digits.length <= 4) return digits;
  const chunks: string[] = [];
  let remaining = digits;
  while (remaining.length > 4) {
    chunks.push(remaining.slice(0, 3));
    remaining = remaining.slice(3);
  }
  chunks.push(remaining);
  return chunks.join(" ");
}

export function buildPhoneNumber(dialCode: string, nationalDigits: string): string {
  const digits = nationalDigits.replace(/\D/g, "");
  return digits ? `${dialCode}${digits}` : "";
}

export function isValidPhoneNumber(value: string): boolean {
  return /^\+[1-9]\d{7,14}$/.test(value);
}

export function formatPhoneNumber(value: string): string {
  if (!isValidPhoneNumber(value)) return value;
  const parsed = parsePhoneNumber(value);
  return `${parsed.dialCode} ${formatNationalDigits(parsed.nationalDigits, parsed.iso)}`;
}
