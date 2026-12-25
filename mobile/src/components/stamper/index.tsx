import { createContext, use, useCallback, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import StamperDom from './stamper-dom';
import type { StampJob, StampOutput } from './types';

const Context = createContext<(job: StampJob) => Promise<string>>(() => Promise.reject(new Error('No stamper')));
/** Returns a function that draws the stamp and resolves with the finished JPEG as base64. */
export const useStamper = () => use(Context);

const TIMEOUT = 40_000;

export function StamperProvider({ children }: { children: ReactNode }) {
  const [job, setJob] = useState<StampJob | null>(null);
  const [generation, setGeneration] = useState(0);
  // Props sent before the web view has loaded are lost, so a job is held back until it says it is ready.
  const [readyGeneration, setReadyGeneration] = useState(-1);
  const waiting = useRef<{ id: string; done: (out: StampOutput) => void } | null>(null);

  const finish = useCallback(async (id: string, out: StampOutput) => {
    if (waiting.current?.id === id) waiting.current.done(out);
  }, []);
  const restart = useCallback(() => {
    setGeneration(g => g + 1);
    waiting.current?.done({ error: 'The phone ran out of memory while drawing the stamp.' });
  }, []);

  const onReady = useCallback(async () => { setReadyGeneration(generation); }, [generation]);

  const run = useCallback((next: StampJob) => new Promise<string>((resolve, reject) => {
    if (waiting.current) { reject(new Error('Another photo is still being stamped.')); return; }
    const timer = setTimeout(() => {
      setGeneration(g => g + 1); // a stuck web view would block the next photo too
      waiting.current?.done({ error: 'Drawing the stamp took too long.' });
    }, TIMEOUT);
    waiting.current = {
      id: next.id,
      done(out) {
        clearTimeout(timer); waiting.current = null; setJob(null);
        if ('error' in out) reject(new Error(out.error)); else resolve(out.base64);
      }
    };
    setJob(next);
  }), []);

  return (
    <Context value={run}>
      {children}
      <View pointerEvents="none" aria-hidden style={{ position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden' }}>
        <StamperDom
          key={generation} job={readyGeneration === generation ? job : null} onDone={finish} onReady={onReady}
          dom={{ style: { width: 1, height: 1 }, scrollEnabled: false, onContentProcessDidTerminate: restart, onRenderProcessGone: restart }}
        />
      </View>
    </Context>
  );
}
