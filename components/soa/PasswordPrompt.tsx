"use client";

import { useState } from "react";
import { Button } from "../ui/Button";
import { Field, FormError, Hint, Input } from "../ui/Field";

export function PasswordPrompt({ wrong, onSubmit, onBack }: { wrong: boolean; onSubmit: (pw: string) => void; onBack: () => void }) {
  const [pw, setPw] = useState("");
  return (
    <form
      className="flex flex-col gap-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        if (pw) onSubmit(pw);
      }}
    >
      <p>
        <b>May password ang PDF.</b> Karaniwan itong birthday o bahagi ng card number mo — tingnan ang email ng bangko.
      </p>
      <Field label="Password">
        <Input type="password" autoComplete="off" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} />
      </Field>
      <FormError>{wrong ? "Mali ang password, subukan ulit." : ""}</FormError>
      <Hint>Sa browser mo lang ginagamit ang password para buksan ang PDF. Hindi ito sine-save o ipinapadala.</Hint>
      <div className="flex justify-between gap-2.5">
        <Button onClick={onBack}>Ibang file</Button>
        <Button variant="dark" type="submit">
          Buksan
        </Button>
      </div>
    </form>
  );
}
