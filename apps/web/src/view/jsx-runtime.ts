import * as runtime from "react/jsx-runtime";
import { localProps } from "../locale";
export const Fragment = runtime.Fragment;
export const jsx: typeof runtime.jsx = (type, props, ...rest) =>
  runtime.jsx(
    type,
    localProps(type, props as Record<string, unknown>, Fragment),
    ...rest,
  );
export const jsxs: typeof runtime.jsxs = (type, props, ...rest) =>
  runtime.jsxs(
    type,
    localProps(type, props as Record<string, unknown>, Fragment),
    ...rest,
  );
