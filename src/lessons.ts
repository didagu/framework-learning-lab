export type Lesson = {
  id: string;
  version: number;
  number: string;
  title: string;
  topic: string;
  minutes: number;
  objective: string;
  vueBridge: string;
  steps: string[];
  hints: string[];
  starterCode: string;
};

export const lessons: Lesson[] = [
  {
    id: "profile-card",
    version: 1,
    number: "01",
    title: "Build a profile card",
    topic: "JSX & components",
    minutes: 10,
    objective: "Turn a small UI into a React component and return JSX from it.",
    vueBridge:
      "A React component is a function that returns UI. JSX lives inside that function, where a Vue single-file component usually has a separate template.",
    steps: [
      "Make ProfileCard render a heading with “Dominic” and text that says “Frontend engineer”.",
      "Add a list with Vue, TypeScript, and React in that order.",
      "Keep App rendering your ProfileCard component.",
    ],
    hints: [
      "Return one enclosing element, such as <article>.",
      "Use <h1>, <p>, <ul>, and <li>. JSX tags must be closed.",
    ],
    starterCode: `function ProfileCard() {
  // Return your profile card here.
  return null;
}

export default function App() {
  return <ProfileCard />;
}
`,
  },
  {
    id: "skill-badges",
    version: 1,
    number: "02",
    title: "Reuse a skill badge",
    topic: "Props & lists",
    minutes: 12,
    objective: "Pass data into a reusable component and render a list from an array.",
    vueBridge:
      "React props are function arguments. Pass them from the parent with JSX attributes; unlike Vue's template loops, lists are usually rendered with array.map().",
    steps: [
      "Make SkillBadge display its name and level props.",
      "Render one badge for Vue / Experienced and one for React / Learning.",
      "Use the skills array and give each mapped badge a stable key.",
    ],
    hints: [
      "Destructure the component argument: function SkillBadge({ name, level }: SkillBadgeProps).",
      "Use skills.map((skill) => <SkillBadge key={skill.name} {...skill} />).",
    ],
    starterCode: `type SkillBadgeProps = {
  name: string;
  level: string;
};

export function SkillBadge({ name, level }: SkillBadgeProps) {
  // Render the values received through props.
  return null;
}

const skills = [
  { name: "Vue", level: "Experienced" },
  { name: "React", level: "Learning" },
];

export default function App() {
  // Render a SkillBadge for each entry in skills.
  return null;
}
`,
  },
  {
    id: "practice-counter",
    version: 1,
    number: "03",
    title: "Track practice sessions",
    topic: "State & events",
    minutes: 15,
    objective: "Update state from button events and derive UI from that state.",
    vueBridge:
      "useState gives a component a value and setter. Calling the setter queues a new render, similar to changing reactive state in Vue; derive the disabled state from the count.",
    steps: [
      "Start at Sessions: 0 and show Add session, Remove session, and Reset buttons.",
      "Add increments the count; Remove decrements it without going below zero.",
      "Reset returns to zero, and Remove is disabled at zero.",
    ],
    hints: [
      "Import useState from react, then call useState(0) inside the component.",
      "Pass a function to onClick, and set disabled={count === 0} on Remove session.",
      "For updates based on the prior value, use setCount((current) => current + 1).",
    ],
    starterCode: `import { useState } from "react";

export default function PracticeCounter() {
  // Create count state and wire up the buttons.
  return null;
}
`,
  },
];
