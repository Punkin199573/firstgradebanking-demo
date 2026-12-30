"use client";

import React from "react";
import { Control, FieldPath, FieldValues } from "react-hook-form";
import { FormField, FormItem } from "@/components/ui/form";
import PhoneInput from "./PhoneInput";

interface PhoneFieldProps<TFieldValues extends FieldValues> {
  control: Control<TFieldValues>;
  name: FieldPath<TFieldValues>;
  label?: string;
  hint?: string;
}

function PhoneField<TFieldValues extends FieldValues>({
  control,
  name,
  label = "Mobile number",
  hint,
}: PhoneFieldProps<TFieldValues>) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const inputId = `phone-${String(name)}`;
        const hintId = hint ? `${inputId}-hint` : undefined;
        const errorId = fieldState.error ? `${inputId}-error` : undefined;
        const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

        return (
          <FormItem className="form-item">
            <label className="form-label" htmlFor={inputId}>
              {label}
            </label>
            <PhoneInput
              id={inputId}
              name={field.name}
              value={typeof field.value === "string" ? field.value : ""}
              onChange={field.onChange}
              onBlur={field.onBlur}
              invalid={Boolean(fieldState.error)}
              describedBy={describedBy}
              placeholder={hint ? undefined : "Mobile number"}
            />
            {hint ? (
              <p id={hintId} className="text-12 text-gray-600">
                {hint}
              </p>
            ) : null}
            {fieldState.error ? (
              <p id={errorId} className="form-message">
                {fieldState.error.message}
              </p>
            ) : null}
          </FormItem>
        );
      }}
    />
  );
}

export default PhoneField;
