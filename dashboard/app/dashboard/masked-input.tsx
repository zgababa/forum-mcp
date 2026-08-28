"use client";

import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type MaskedInputProps = {
  name?: string;
  value: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  required?: boolean;
  placeholder?: string;
  readOnly?: boolean;
  copyable?: boolean;
  className?: string;
};

export function MaskedInput({
  name,
  value,
  onChange,
  required,
  placeholder,
  readOnly,
  copyable,
  className,
}: MaskedInputProps) {
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  const copyResetTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (copyResetTimeout.current) clearTimeout(copyResetTimeout.current);
  }, []);

  async function onCopy() {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    if (copyResetTimeout.current) clearTimeout(copyResetTimeout.current);
    copyResetTimeout.current = setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="flex gap-2">
      <Input
        type={revealed ? "text" : "password"}
        name={name}
        value={value}
        onChange={onChange}
        required={required}
        placeholder={placeholder}
        readOnly={readOnly}
        className={className}
      />
      <Button type="button" variant="outline" size={readOnly ? "sm" : undefined} onClick={() => setRevealed((current) => !current)}>
        {revealed ? "Hide" : "Reveal"}
      </Button>
      {copyable && (
        <Button type="button" variant="outline" size="sm" onClick={onCopy}>
          {copied ? "Copied" : "Copy"}
        </Button>
      )}
    </div>
  );
}
