// These checks run inside Sandpack's preview, against the learner's rendered UI.
// They are teaching feedback and intentionally contain no secrets or credentials.
export const checks: Record<string, string> = {
  "profile-card": `export async function runChecks() {
  const root = document.getElementById("root");
  const text = (element) => element?.textContent?.trim() ?? "";
  const items = [...root.querySelectorAll("li")].map(text);
  return [
    { name: "The card shows Dominic as a heading", passed: [...root.querySelectorAll("h1, h2, h3")].some((heading) => text(heading) === "Dominic") },
    { name: "The card shows the frontend engineer role", passed: root.textContent.includes("Frontend engineer") },
    { name: "The skills appear in the right order", passed: JSON.stringify(items) === JSON.stringify(["Vue", "TypeScript", "React"]) },
  ];
}
`,
  "skill-badges": `export async function runChecks() {
  const root = document.getElementById("root");
  const badges = [...root.querySelectorAll("article")];
  const text = (element) => element?.textContent?.trim() ?? "";
  return [
    { name: "Two badge components render", passed: badges.length === 2 },
    { name: "Vue receives its name and level", passed: badges.some((badge) => text(badge.querySelector("h2, h3")) === "Vue" && badge.textContent.includes("Experienced")) },
    { name: "React receives its name and level", passed: badges.some((badge) => text(badge.querySelector("h2, h3")) === "React" && badge.textContent.includes("Learning")) },
  ];
}
`,
  "practice-counter": `export async function runChecks() {
  const root = document.getElementById("root");
  const results = [];
  const button = (label) => [...root.querySelectorAll("button")].find((item) => item.textContent.trim() === label);
  const hasCount = (count) => root.textContent.includes("Sessions: " + count);
  const tick = () => new Promise((resolve) => setTimeout(resolve, 40));
  const add = button("Add session");
  const remove = button("Remove session");
  const reset = button("Reset");
  results.push({ name: "Starts at zero and cannot remove", passed: hasCount(0) && remove?.disabled === true });
  results.push({ name: "Shows all three controls", passed: Boolean(add && remove && reset) });
  if (add && remove && reset) {
    add.click(); await tick();
    add.click(); await tick();
    results.push({ name: "Add session updates state", passed: hasCount(2) });
    remove.click(); await tick();
    results.push({ name: "Remove session updates state", passed: hasCount(1) });
    reset.click(); await tick();
    results.push({ name: "Reset returns to zero", passed: hasCount(0) && remove.disabled === true });
  } else {
    results.push({ name: "Add session updates state", passed: false });
    results.push({ name: "Remove session updates state", passed: false });
    results.push({ name: "Reset returns to zero", passed: false });
  }
  return results;
}
`,
};

export const sandboxEntry = `import React, { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { runChecks } from "./checks";
import "./styles.css";

const root = createRoot(document.getElementById("root"));
root.render(<StrictMode><App /></StrictMode>);
requestAnimationFrame(() => window.parent.postMessage({ type: "REACT_LAB_PREVIEW_READY" }, "*"));

window.addEventListener("message", async (event) => {
  if (event.data?.type !== "REACT_LAB_RUN_CHECKS") return;
  try {
    const results = await runChecks();
    window.parent.postMessage({ type: "REACT_LAB_CHECK_RESULTS", nonce: event.data.nonce, results }, event.origin);
  } catch (error) {
    window.parent.postMessage({ type: "REACT_LAB_CHECK_RESULTS", nonce: event.data.nonce, error: String(error) }, event.origin);
  }
});
`;
