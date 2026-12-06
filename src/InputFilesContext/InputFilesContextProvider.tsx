import { useMemo, useState } from "react";
import { InputFile, InputFilesContext } from "./InputFilesContext";

interface InputFilesProviderProps {
  /** The input files to start with, such as those of the link the page opened with */
  initialInputs?: InputFile[];
  children: React.ReactNode;
}

export function InputFilesProvider({
  initialInputs,
  children,
}: InputFilesProviderProps) {
  const [inputs, setInputs] = useState<InputFile[]>(initialInputs ?? []);

  const value = useMemo(() => ({ inputs, setInputs }), [inputs]);

  return (
    <InputFilesContext.Provider value={value}>
      {children}
    </InputFilesContext.Provider>
  );
}
