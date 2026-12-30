import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

import { Control, FieldPath, FieldValues } from "react-hook-form";
import { FormField, FormLabel, FormControl, FormMessage } from "../ui/form";
import { Input } from "../ui/input";

interface CustomInputProps<TFieldValues extends FieldValues> {
  control: Control<TFieldValues>;
  name: FieldPath<TFieldValues>;
  label: string;
  placeholder: string;
  autoComplete?: string;
  hint?: string;
}

function CustomInput<TFieldValues extends FieldValues>({
  control,
  name,
  label,
  placeholder,
  autoComplete,
  hint,
}: CustomInputProps<TFieldValues>) {
  const [passwordVisible, setPasswordVisible] = useState(false);
  const isPassword = String(name) === "password";

  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <div className="form-item">
          <FormLabel className="form-label">{label}</FormLabel>
          <div className="flex w-full flex-col">
            <FormControl>
              <div className="relative">
                <Input
                  placeholder={placeholder}
                  className={`input-class ${isPassword ? "pr-12" : ""}`}
                  type={isPassword && !passwordVisible ? "password" : "text"}
                  autoComplete={autoComplete}
                  {...field}
                />
                {isPassword && (
                  <button
                    type="button"
                    className="password-visibility-toggle"
                    aria-label={passwordVisible ? "Hide password" : "Show password"}
                    aria-pressed={passwordVisible}
                    onClick={() => setPasswordVisible((visible) => !visible)}
                  >
                    {passwordVisible ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                )}
              </div>
            </FormControl>
            {hint ? <p className="mt-1.5 text-12 text-gray-600">{hint}</p> : null}
            <FormMessage className="form-message mt-2" />
          </div>
        </div>
      )}
    />
  );
}

export default CustomInput;
