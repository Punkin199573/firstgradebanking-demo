"use client";

import React, { useState } from "react";
import {
  buildPhoneNumber,
  formatNationalDigits,
  getPhoneCountry,
  maxNationalDigits,
  parsePhoneNumber,
  phoneCountries,
} from "@/lib/phone";

interface PhoneInputProps {
  id: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  invalid?: boolean;
  describedBy?: string;
  placeholder?: string;
}

const PhoneInput = ({
  id,
  name,
  value,
  onChange,
  onBlur,
  invalid,
  describedBy,
  placeholder,
}: PhoneInputProps) => {
  const parsed = parsePhoneNumber(value);
  const [countryIso, setCountryIso] = useState(parsed.iso);
  const country = getPhoneCountry(value ? parsed.iso : countryIso);
  const nationalDigits = parsed.nationalDigits;

  const handleCountryChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const nextCountry = getPhoneCountry(event.target.value);
    setCountryIso(nextCountry.iso);
    if (nationalDigits) {
      const digits = nationalDigits.slice(0, maxNationalDigits(nextCountry.iso));
      onChange(buildPhoneNumber(nextCountry.dialCode, digits));
    }
  };

  const handleNumberChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const digits = event.target.value
      .replace(/\D/g, "")
      .slice(0, maxNationalDigits(country.iso));
    onChange(buildPhoneNumber(country.dialCode, digits));
  };

  return (
    <div className="phone-field" data-invalid={invalid ? "true" : undefined}>
      <select
        aria-label="Country calling code"
        className="phone-field-select"
        value={country.iso}
        onChange={handleCountryChange}
      >
        {phoneCountries.map((option) => (
          <option key={option.iso} value={option.iso} aria-label={`${option.name} (${option.dialCode})`}>
            {option.iso} {option.dialCode}
          </option>
        ))}
      </select>
      <div className="phone-field-number">
        <span className="phone-field-dial" aria-hidden="true">
          {country.dialCode}
        </span>
        <input
          id={id}
          name={name}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          className="phone-field-input"
          placeholder={placeholder ?? "Mobile number"}
          value={formatNationalDigits(nationalDigits, country.iso)}
          onChange={handleNumberChange}
          onBlur={onBlur}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
        />
      </div>
    </div>
  );
};

export default PhoneInput;
