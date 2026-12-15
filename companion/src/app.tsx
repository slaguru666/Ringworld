import { useEffect, useState } from "preact/hooks";
import { RingMark, RollOverlay } from "./ui/components";
import { Roster } from "./screens/Roster";
import { Creator } from "./screens/Creator";
import { Sheet } from "./screens/Sheet";
import { Dice } from "./screens/Dice";
import { Combat } from "./screens/Combat";
import { Reference } from "./screens/Reference";

function useHash() {
  const [hash, setHash] = useState(location.hash || "#/");
  useEffect(() => {
    const on = () => {
      setHash(location.hash || "#/");
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return hash;
}

export const go = (path: string) => {
  location.hash = path;
};

const NAV = [
  { path: "#/", label: "Crew", icon: "◎" },
  { path: "#/dice", label: "Dice", icon: "⬡" },
  { path: "#/combat", label: "Impulses", icon: "◷" },
  { path: "#/ref", label: "Rules", icon: "☰" }
];

export function App() {
  const hash = useHash();
  const [, route, arg] = hash.replace(/^#/, "").split("/");

  let screen;
  if (route === "new") screen = <Creator />;
  else if (route === "x" && arg) screen = <Sheet id={arg} />;
  else if (route === "dice") screen = <Dice />;
  else if (route === "combat") screen = <Combat />;
  else if (route === "ref") screen = <Reference />;
  else screen = <Roster />;

  const active = route === "x" || route === "new" || !route ? "#/" : `#/${route}`;

  return (
    <div class="shell">
      <header class="topbar">
        <a class="brand" href="#/">
          <RingMark />
          <span>
            <b>RINGWORLD</b>
            <small>Explorer Companion</small>
          </span>
        </a>
        <nav class="nav">
          {NAV.map((n) => (
            <a href={n.path} class={active === n.path ? "active" : ""}>
              <i aria-hidden="true">{n.icon}</i>
              <span>{n.label}</span>
            </a>
          ))}
        </nav>
      </header>
      <main class="main">{screen}</main>
      <RollOverlay />
    </div>
  );
}
