import { useEffect, useRef, useState } from 'react';
import type Matter from 'matter-js';
import { LOGICAL_WORLD_HEIGHT, LOGICAL_WORLD_WIDTH } from '../constants';
import { renderWorld } from '../rendering/canvasRenderer';

export interface GameCanvasProps {
  /** Returns the current physics bodies; called once per animation frame. */
  getBodies(): readonly Matter.Body[];
}

const CONTEXT_ERROR_MESSAGE =
  'この端末では描画機能を初期化できませんでした。対応ブラウザで再読み込みしてください。';

/** Mounts the game canvas, sized for devicePixelRatio, and redraws the world every frame. */
export function GameCanvas({ getBodies }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const getBodiesRef = useRef(getBodies);
  const [contextFailed, setContextFailed] = useState(false);

  useEffect(() => {
    getBodiesRef.current = getBodies;
  }, [getBodies]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const context = canvas.getContext('2d');
    if (!context) {
      setContextFailed(true);
      return;
    }

    const devicePixelRatio = window.devicePixelRatio || 1;
    canvas.width = Math.round(LOGICAL_WORLD_WIDTH * devicePixelRatio);
    canvas.height = Math.round(LOGICAL_WORLD_HEIGHT * devicePixelRatio);
    context.setTransform(
      canvas.width / LOGICAL_WORLD_WIDTH,
      0,
      0,
      canvas.height / LOGICAL_WORLD_HEIGHT,
      0,
      0,
    );

    let frame = 0;
    const draw = () => {
      renderWorld(context, getBodiesRef.current());
      frame = window.requestAnimationFrame(draw);
    };
    frame = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, []);

  if (contextFailed) {
    return <p role="alert">{CONTEXT_ERROR_MESSAGE}</p>;
  }

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label="味噌カツタワーの描画領域"
      style={{
        display: 'block',
        width: '100%',
        maxWidth: LOGICAL_WORLD_WIDTH,
        height: 'auto',
        aspectRatio: `${LOGICAL_WORLD_WIDTH} / ${LOGICAL_WORLD_HEIGHT}`,
      }}
    />
  );
}
