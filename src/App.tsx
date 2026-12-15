import { Component, type ErrorInfo, type ReactNode } from 'react';
import { GameCanvas, GameHud, ResultScreen, SetupScreen } from './components';
import { COLLAPSE_LIMIT } from './constants';
import { ITEM_CATALOG } from './domain';
import { useGameController } from './controller/useGameController';

interface ErrorBoundaryState {
  readonly hasError: boolean;
}

/** Stops play after an unrecoverable error and shows recovery guidance, never a score. */
class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Unrecoverable game error', error, info.componentStack);
  }

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <section role="alert">
        <h1>The game stopped unexpectedly</h1>
        <p>
          The current match was stopped, and no score is shown because it may be
          incomplete. Reload the page to start a new match.
        </p>
        <button type="button" onClick={() => window.location.reload()}>
          Reload
        </button>
      </section>
    );
  }
}

function Game() {
  const { state, startMatch, restart, commands, getBodies } = useGameController();

  if (state.phase === 'setup') {
    return <SetupScreen onStart={startMatch} />;
  }

  if (state.phase === 'results') {
    return <ResultScreen players={state.players} onRestart={restart} />;
  }

  const activeItem = state.activeTurn
    ? ITEM_CATALOG.find((item) => item.kind === state.activeTurn?.item) ?? null
    : null;

  return (
    <main>
      <div className="game-layout">
        <div className="score-region">
          <GameHud
            players={state.players}
            currentPlayerIndex={state.currentPlayerIndex}
            collapseCount={state.collapseCount}
            collapseLimit={COLLAPSE_LIMIT}
            selectedItem={
              activeItem ? { label: activeItem.label, points: activeItem.points } : null
            }
            turnPhase={state.activeTurn?.phase ?? null}
            feedback={
              state.lastOutcome ? { scoreDelta: state.lastOutcome.scoreDelta } : null
            }
            commands={commands}
          />
        </div>
        <div className="game-region">
          <GameCanvas getBodies={getBodies} />
        </div>
      </div>
    </main>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <Game />
    </ErrorBoundary>
  );
}

export default App;
