import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  SandpackCodeEditor,
  SandpackConsole,
  SandpackPreview,
  SandpackProvider,
  useSandpack,
} from "@codesandbox/sandpack-react";
import { checks, sandboxEntry } from "./checks";
import { lessons, type Lesson } from "./lessons";

type LessonProgress = { completed: boolean; completedAt?: string };
type Progress = Record<string, LessonProgress>;
type CheckState = "idle" | "running" | "passed" | "failed";
type CheckResult = { name: string; passed: boolean };

const progressKey = "react-learning-lab:progress:v1";
const activeLessonKey = "react-learning-lab:active-lesson:v1";
const sandboxSetup = {
  dependencies: { react: "19.3.1", "react-dom": "19.3.1" },
};
const sandboxOptions = { visibleFiles: ["/App.tsx"], activeFile: "/App.tsx" };
const draftKey = (lesson: Lesson) =>
  `react-learning-lab:draft:${lesson.id}:v${lesson.version}`;

function readProgress(): Progress {
  try {
    return JSON.parse(localStorage.getItem(progressKey) || "{}") as Progress;
  } catch {
    return {};
  }
}

function readDraft(lesson: Lesson): string {
  try {
    return localStorage.getItem(draftKey(lesson)) ?? lesson.starterCode;
  } catch {
    return lesson.starterCode;
  }
}

function DraftSaver({ lesson }: { lesson: Lesson }) {
  const { sandpack } = useSandpack();
  const code = sandpack.files["/App.tsx"]?.code;

  useEffect(() => {
    if (code === undefined) return;
    const timeout = window.setTimeout(() => {
      try {
        localStorage.setItem(draftKey(lesson), code);
      } catch {
        // The editor remains usable when browser storage is unavailable.
      }
    }, 500);
    return () => window.clearTimeout(timeout);
  }, [code, lesson]);

  return null;
}

function PreviewStatus() {
  const { sandpack } = useSandpack();
  return sandpack.error ? (
    <div className="preview-error" role="alert">{sandpack.error.message}</div>
  ) : sandpack.status === "timeout" ? (
    <div className="preview-error" role="alert">The preview timed out. Try refreshing it.</div>
  ) : null;
}

function PreviewSync({
  initialCode,
  workspaceRef,
}: {
  initialCode: string;
  workspaceRef: React.RefObject<HTMLDivElement | null>;
}) {
  const { sandpack } = useSandpack();
  const latestCode = useRef(sandpack.files["/App.tsx"]?.code);
  const restart = useRef(sandpack.runSandpack);
  const ready = useRef(false);
  latestCode.current = sandpack.files["/App.tsx"]?.code;
  restart.current = sandpack.runSandpack;

  useEffect(() => {
    let retry: number | undefined;
    const onMessage = (event: MessageEvent) => {
      const iframe = workspaceRef.current?.querySelector<HTMLIFrameElement>(".preview-panel iframe");
      if (event.source !== iframe?.contentWindow || event.data?.type !== "REACT_LAB_PREVIEW_READY") return;
      if (ready.current) return;
      ready.current = true;

      // Sandpack can discard an edit while its first client is still starting.
      // Recreate that client once with the latest code; subsequent edits use HMR.
      if (latestCode.current !== initialCode) {
        retry = window.setTimeout(() => void restart.current(), 300);
      }
    };
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      window.clearTimeout(retry);
    };
  }, [initialCode, workspaceRef]);

  return null;
}

function ExerciseRunner({
  lesson,
  initialCode,
  onComplete,
  onCheck,
}: {
  lesson: Lesson;
  initialCode: string;
  onComplete: () => void;
  onCheck: (state: CheckState, summary: string) => void;
}) {
  const workspaceRef = useRef<HTMLDivElement>(null);
  const pendingRef = useRef<{ nonce: string; timeout: number } | null>(null);
  const [results, setResults] = useState<CheckResult[]>([]);
  const files = useMemo(
    () => ({
      "/App.tsx": { code: initialCode, active: true },
      "/index.tsx": { code: sandboxEntry, hidden: true, readOnly: true },
      "/checks.ts": { code: checks[lesson.id], hidden: true, readOnly: true },
    }),
    [initialCode, lesson],
  );

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const iframe = workspaceRef.current?.querySelector<HTMLIFrameElement>(".preview-panel iframe");
      const data = event.data as {
        type?: string;
        nonce?: string;
        results?: CheckResult[];
        error?: string;
      } | null;
      if (event.source !== iframe?.contentWindow || data?.type !== "REACT_LAB_CHECK_RESULTS") return;
      if (!pendingRef.current || data.nonce !== pendingRef.current.nonce) return;

      window.clearTimeout(pendingRef.current.timeout);
      pendingRef.current = null;
      if (data.error || !Array.isArray(data.results) || data.results.length === 0) {
        onCheck("failed", data.error || "The checks could not run. Check the preview for errors.");
        return;
      }

      setResults(data.results);
      const passed = data.results.filter((result) => result.passed).length;
      if (passed === data.results.length) {
        onCheck("passed", `${passed} checks passed. Nice work!`);
        onComplete();
      } else {
        onCheck("failed", `${passed} of ${data.results.length} checks passed. Keep going.`);
      }
    };

    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      if (pendingRef.current) window.clearTimeout(pendingRef.current.timeout);
    };
  }, [onCheck, onComplete]);

  function runChecks() {
    const iframe = workspaceRef.current?.querySelector<HTMLIFrameElement>(".preview-panel iframe");
    if (!iframe?.contentWindow) {
      onCheck("failed", "The preview is still starting. Try again in a moment.");
      return;
    }
    if (pendingRef.current) window.clearTimeout(pendingRef.current.timeout);
    const nonce = crypto.randomUUID();
    const timeout = window.setTimeout(() => {
      pendingRef.current = null;
      onCheck("failed", "The preview did not respond. Check for a code error, then try again.");
    }, 10000);
    pendingRef.current = { nonce, timeout };
    setResults([]);
    onCheck("running", "Running checks against your preview…");
    iframe.contentWindow.postMessage({ type: "REACT_LAB_RUN_CHECKS", nonce }, "*");
  }

  return (
    <SandpackProvider
      template="vite-react-ts"
      theme="dark"
      files={files}
      customSetup={sandboxSetup}
      options={sandboxOptions}
    >
      <DraftSaver lesson={lesson} />
      <PreviewSync initialCode={initialCode} workspaceRef={workspaceRef} />
      <div className="workspace-grid" ref={workspaceRef}>
        <section className="workspace-panel editor-panel" aria-label="Code editor">
          <div className="panel-heading">
            <span className="panel-kicker">YOUR WORKSPACE</span>
            <span className="file-pill">App.tsx</span>
          </div>
          <SandpackCodeEditor showLineNumbers showTabs={false} wrapContent />
        </section>
        <div className="result-column">
          <section className="workspace-panel preview-panel" aria-label="Live preview">
            <div className="panel-heading">
              <span className="panel-kicker">LIVE PREVIEW</span>
              <span className="live-indicator">Live</span>
            </div>
            <SandpackPreview showOpenInCodeSandbox={false} />
            <PreviewStatus />
          </section>
          <section className="workspace-panel tests-panel" aria-label="Exercise checks">
            <div className="panel-heading">
              <span className="panel-kicker">CHECK YOUR WORK</span>
              <span className="test-hint">Checks use the live preview</span>
            </div>
            <div className="check-content">
              <p>When your preview looks right, run the checks to see what is complete.</p>
              <button type="button" className="run-button" onClick={runChecks}>Run checks <span aria-hidden="true">→</span></button>
              {results.length > 0 && (
                <ul className="check-list">
                  {results.map((result) => (
                    <li key={result.name} className={result.passed ? "pass" : "fail"}>
                      <span aria-hidden="true">{result.passed ? "✓" : "×"}</span>{result.name}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>
      </div>
      <details className="console-details">
        <summary>Preview console</summary>
        <SandpackConsole />
      </details>
    </SandpackProvider>
  );
}

export default function App() {
  const [activeId, setActiveId] = useState(() => {
    try {
      const saved = localStorage.getItem(activeLessonKey);
      return lessons.find((item) => item.id === saved)?.id ?? lessons[0].id;
    } catch {
      return lessons[0].id;
    }
  });
  const [progress, setProgress] = useState<Progress>(readProgress);
  const [revealedHints, setRevealedHints] = useState(0);
  const [resetCount, setResetCount] = useState(0);
  const [checkState, setCheckState] = useState<CheckState>("idle");
  const [checkSummary, setCheckSummary] = useState("");
  const lesson = lessons.find((item) => item.id === activeId) ?? lessons[0];
  const initialCode = useMemo(() => readDraft(lesson), [lesson.id, resetCount]);
  const completedCount = lessons.filter((item) => progress[item.id]?.completed).length;
  const completionPercent = Math.round((completedCount / lessons.length) * 100);
  const currentIndex = lessons.findIndex((item) => item.id === lesson.id);

  function selectLesson(id: string) {
    setActiveId(id);
    try {
      localStorage.setItem(activeLessonKey, id);
    } catch {
      // The lesson still changes for this session.
    }
    setRevealedHints(0);
    setCheckState("idle");
    setCheckSummary("");
  }

  const markComplete = useCallback(() => {
    setProgress((current) => {
      if (current[lesson.id]?.completed) return current;
      const next = {
        ...current,
        [lesson.id]: { completed: true, completedAt: new Date().toISOString() },
      };
      try {
        localStorage.setItem(progressKey, JSON.stringify(next));
      } catch {
        // Progress remains available for the current session.
      }
      return next;
    });
  }, [lesson.id]);

  const updateCheck = useCallback((state: CheckState, summary: string) => {
    setCheckState(state);
    setCheckSummary(summary);
  }, []);

  function resetCode() {
    try {
      localStorage.removeItem(draftKey(lesson));
    } catch {
      // The editor can still reset in memory.
    }
    setResetCount((count) => count + 1);
    setCheckState("idle");
    setCheckSummary("");
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">{`{ }`}</span>
          <div>
            <strong>React Learning Lab</strong>
            <span>Build while you learn</span>
          </div>
        </div>

        <div className="course-summary">
          <div className="summary-topline"><span>YOUR COURSE</span><span>{completionPercent}%</span></div>
          <h2>React foundations</h2>
          <p>Three focused exercises. Real code, immediate feedback.</p>
          <div className="progress-track" role="progressbar" aria-valuenow={completedCount} aria-valuemin={0} aria-valuemax={lessons.length} aria-label="Lessons completed">
            <div style={{ width: `${completionPercent}%` }} />
          </div>
          <small>{completedCount} of {lessons.length} lessons complete</small>
        </div>

        <nav className="lesson-nav" aria-label="Course lessons">
          <span className="nav-label">THE LEARNING PATH</span>
          {lessons.map((item) => (
            <button
              type="button"
              key={item.id}
              className={`lesson-nav-item ${item.id === lesson.id ? "active" : ""}`}
              aria-current={item.id === lesson.id ? "step" : undefined}
              onClick={() => selectLesson(item.id)}
            >
              <span className={`lesson-number ${progress[item.id]?.completed ? "done" : ""}`}>
                {progress[item.id]?.completed ? "✓" : item.number}
              </span>
              <span className="lesson-nav-copy"><strong>{item.title}</strong><small>{item.topic}</small></span>
              <span className="lesson-chevron" aria-hidden="true">›</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">Built for practice, one component at a time.</div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">Course <span>/</span> React foundations <span>/</span> Lesson {lesson.number}</div>
          <div className="topbar-note"><span className="status-dot" /> Progress saved in this browser</div>
        </header>

        <div className="lesson-content">
          <div className="lesson-heading">
            <div>
              <div className="eyebrow">LESSON {lesson.number} <span>·</span> {lesson.topic.toUpperCase()}</div>
              <h1>{lesson.title}</h1>
              <p className="lesson-objective">{lesson.objective}</p>
            </div>
            <span className="time-chip">◷ &nbsp;{lesson.minutes} min</span>
          </div>

          <div className="brief-grid">
            <section className="brief-card task-card">
              <span className="card-label">YOUR TASK</span>
              <ol>{lesson.steps.map((step) => <li key={step}>{step}</li>)}</ol>
            </section>
            <section className="brief-card bridge-card">
              <span className="card-label">IF YOU KNOW VUE</span>
              <p>{lesson.vueBridge}</p>
            </section>
          </div>

          <div className="workspace-toolbar">
            <div><strong>Practice space</strong><span> Edit the code and see the result instantly.</span></div>
            <button type="button" className="text-button" onClick={resetCode}>Reset starter code</button>
          </div>

          <ExerciseRunner
            key={`${lesson.id}:${resetCount}`}
            lesson={lesson}
            initialCode={initialCode}
            onComplete={markComplete}
            onCheck={updateCheck}
          />

          {checkState !== "idle" && <div className={`check-banner ${checkState}`} role="status">Last check: {checkSummary}</div>}

          <div className="lesson-bottom">
            <div className="hint-area">
              <button
                type="button"
                className="hint-button"
                disabled={revealedHints >= lesson.hints.length}
                onClick={() => setRevealedHints((count) => count + 1)}
              >
                {revealedHints === 0 ? "Need a hint?" : revealedHints < lesson.hints.length ? "Show another hint" : "All hints shown"}
              </button>
              {lesson.hints.slice(0, revealedHints).map((hint, index) => (
                <p className="hint" key={hint}><strong>Hint {index + 1}:</strong> {hint}</p>
              ))}
            </div>
            {currentIndex < lessons.length - 1 && (
              <button type="button" className="next-button" onClick={() => selectLesson(lessons[currentIndex + 1].id)}>
                Next lesson <span aria-hidden="true">→</span>
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
