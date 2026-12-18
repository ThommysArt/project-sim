import * as runtime from "react/jsx-dev-runtime";
import { localProps } from "../locale";
export const Fragment = runtime.Fragment;
export const jsxDEV: typeof runtime.jsxDEV = (type, props, ...rest) =>
  runtime.jsxDEV(
    type,
    localProps(type, props as Record<string, unknown>, Fragment),
    ...rest,
  );
