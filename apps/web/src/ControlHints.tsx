import { createContext, useContext } from "react";
import type { ControllerCommand } from "../../../packages/world/src/controller";

export type InputHints = {
  mode: "keyboard" | "controller";
  move: string;
  interact: string;
  confirm: string;
  back: string;
  previousTab: string;
  nextTab: string;
  map: string;
  menu: string;
  navigate: string;
  adjusting: boolean;
};

export const keyboardHints: InputHints = {
  mode: "keyboard",
  move: "W A S D",
  interact: "E",
  confirm: "Enter",
  back: "Esc",
  previousTab: "[",
  nextTab: "]",
  map: "M",
  menu: "Esc",
  navigate: "Tab",
  adjusting: false,
};

export const NavigationHints = createContext(keyboardHints);
export const useControlHints = () => useContext(NavigationHints);

export type GamepadHints = Record<ControllerCommand, string> & { move: string };

export function MenuHints({ canGoBack = true }: { canGoBack?: boolean }) {
  const hints = useControlHints();
  return (
    <div className="menu-hints" aria-label="Controls">
      {hints.adjusting ? (
        <>
          <span>
            <kbd>← →</kbd> Adjust
          </span>
          <span>
            <kbd>{hints.confirm}</kbd> Done
          </span>
        </>
      ) : (
        <>
          <span>
            <kbd>{hints.navigate}</kbd> Navigate
          </span>
          <span>
            <kbd>{hints.confirm}</kbd> Select
          </span>
        </>
      )}
      {canGoBack && (
        <span>
          <kbd>{hints.back}</kbd> Back
        </span>
      )}
    </div>
  );
}
