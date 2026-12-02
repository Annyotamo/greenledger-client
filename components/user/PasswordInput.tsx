"use client";

import { useState } from "react";
import { MaterialIcon } from "@/components/icons/MaterialIcon";
import { Input } from "@/components/ui/input";

interface PasswordInputProps {
    id?: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    disabled?: boolean;
    autoFocus?: boolean;
    autoComplete?: string;
}

export function PasswordInput({
    id,
    value,
    onChange,
    placeholder = "Enter your current password",
    disabled = false,
    autoFocus = false,
    autoComplete = "current-password",
}: PasswordInputProps) {
    const [visible, setVisible] = useState(false);

    return (
        <div className="relative">
            <Input
                id={id}
                type={visible ? "text" : "password"}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                autoFocus={autoFocus}
                autoComplete={autoComplete}
                disabled={disabled}
                className="pr-10"
            />
            <button
                type="button"
                onClick={() => setVisible((prev) => !prev)}
                disabled={disabled}
                aria-label={visible ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant/70 hover:text-on-surface cursor-pointer">
                <MaterialIcon name={visible ? "visibility_off" : "visibility"} size="xs" />
            </button>
        </div>
    );
}
