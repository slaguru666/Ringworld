import { useEffect, useState } from "preact/hooks";
import { ConfirmHost, RingMark, RollOverlay } from "./ui/components";
import { Roster } from "./screens/Roster";
import { Creator } from "./screens/Creator";
import { Sheet } from "./screens/Sheet";
import { Dice } from "./screens/Dice";
import { Combat } from "./screens/Combat";
import { Reference } from "./screens/Reference";

function useHash() {
  const [hash, setHash] = useState(location.hash || "#crew");
  useEffect(() => {
    const on = () => {
      setHash(location.hash || "#crew");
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
  { path: "#crew", label: "Crew", icon: "◎" },
  { path: "#dice", label: "Dice", icon: "⬡" },
  { path: "#combat", label: "Impulses", icon: "◷" },
  { path: "#ref", label: "Rules", icon: "☰" }
];

export function App() {
  const hash = useHash();
  const raw = hash.replace(/^#\/?/, "");
  const [route, arg] = raw.startsWith("x-") ? ["x", raw.slice(2)] : [raw];

  let screen;
  if (route === "new") screen = <Creator />;
  else if (route === "x" && arg) screen = <Sheet id={arg} />;
  else if (route === "dice") screen = <Dice />;
  else if (route === "combat") screen = <Combat />;
  else if (route === "ref") screen = <Reference />;
  else screen = <Roster />;

  const active = route === "x" || route === "new" || !route || route === "crew" ? "#crew" : `#${route}`;

  return (
    <div class="shell">
      <header class="topbar">
        <a class="brand" href="#crew">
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
      <ConfirmHost />
    </div>
  );
}
