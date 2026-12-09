"use client";

import { useState } from "react";
import { Button } from "../ui/Button";
import { Field, FormError, Hint, Input } from "../ui/Field";

/** Requests a PDF password and forwards it to the caller when the form is submitted. */
export function PasswordPrompt({
  isPasswordIncorrect,
  onSubmit,
  onBack,
}: {
  isPasswordIncorrect: boolean;
  onSubmit: (password: string) => void;
  onBack: () => void;
}) {
  const [password, setPassword] = useState("");
  return (
    <form
      className="flex flex-col gap-3.5"
      onSubmit={(submitEvent) => {
        submitEvent.preventDefault();
        if (password) onSubmit(password);
      }}
    >
      <p>
        <b>May password ang PDF.</b> Karaniwan itong birthday o bahagi ng card number mo — tingnan ang email ng bangko.
      </p>
      <Field label="Password">
        <Input type="password" autoComplete="off" autoFocus value={password} onChange={(event) => setPassword(event.target.value)} />
      </Field>
      <FormError>{isPasswordIncorrect ? "Mali ang password, subukan ulit." : ""}</FormError>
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
