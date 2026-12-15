import { useId, useState, type FormEvent } from 'react';

import { PLAYER_COUNT, PLAYER_INDICES } from '../constants';
import { validatePlayerNames } from '../domain';
import type { PlayerNames } from '../domain';

export interface SetupScreenProps {
  readonly onStart: (names: PlayerNames) => void;
}

const EMPTY_NAMES: readonly string[] = Object.freeze(
  Array.from({ length: PLAYER_COUNT }, () => ''),
);

export function SetupScreen({ onStart }: SetupScreenProps) {
  const formId = useId();
  const [names, setNames] = useState<readonly string[]>(EMPTY_NAMES);

  const validNames = validatePlayerNames(names);
  const isValid = validNames !== null;

  function handleNameChange(index: number, value: string) {
    setNames((current) =>
      current.map((name, nameIndex) => (nameIndex === index ? value : name)),
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (validNames !== null) {
      onStart(validNames);
    }
  }

  return (
    <form onSubmit={handleSubmit} aria-labelledby={`${formId}-title`}>
      <h1 id={`${formId}-title`}>Miso Katsu Tower Battle</h1>
      {PLAYER_INDICES.map((index) => {
        const inputId = `${formId}-player-${index}`;
        const errorId = `${inputId}-error`;
        const isBlank = names[index].trim().length === 0;

        return (
          <div key={index}>
            <label htmlFor={inputId}>{`Player ${index + 1} name`}</label>
            <input
              id={inputId}
              type="text"
              value={names[index]}
              onChange={(event) => handleNameChange(index, event.target.value)}
              aria-invalid={isBlank}
              aria-describedby={isBlank ? errorId : undefined}
            />
            {isBlank && (
              <p id={errorId} role="alert">
                Enter a name for Player {index + 1}.
              </p>
            )}
          </div>
        );
      })}
      <button type="submit" disabled={!isValid}>
        Start match
      </button>
    </form>
  );
}
