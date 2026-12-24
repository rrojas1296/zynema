import postcss from "postcss";
import parseSelector from "postcss-selector-parser";
import parseValue from "postcss-value-parser";

// TV apps target a 16:9 canvas. Pick an equivalent size at 1280×720 for the few
// fluid min/max/clamp values M76 cannot parse, retaining the selected size unit.
function length(value) {
  const terms = value.match(/(?:[+-]\s*)?(?:\d*\.)?\d+(?:rem|px|vw|vh)/g);
  if (!terms || terms.join("").replace(/\s/g, "") !== value.replace(/\s/g, "")) return NaN;
  const unit = { rem: 20, px: 1, vw: 12.8, vh: 7.2 };
  return terms.reduce((sum, term) => sum + parseFloat(term.replace(/\s/g, "")) * unit[term.match(/[a-z]+$/)[0]], 0);
}

function lowerSizes(value) {
  return parseValue(value.replace(/(\d)dvh\b/g, "$1vh")).walk((node) => {
    if (node.type !== "function" || !["clamp", "min", "max"].includes(node.value)) return;
    const parts = [];
    let start = 0;
    for (let i = 0; i <= node.nodes.length; i++) {
      if (i < node.nodes.length && node.nodes[i].value !== ",") continue;
      parts.push(lowerSizes(parseValue.stringify(node.nodes.slice(start, i))).trim());
      start = i + 1;
    }
    const expression = (part) => part.replace(/^calc\((.*)\)$/, "$1");
    // All current percentage min() uses have a separate max-width or live
    // in panels with sufficient room for their fixed-size flex items.
    if (node.value === "min" && parts.some((part) => part.includes("%"))) {
      const fixed = parts.find((part) => Number.isFinite(length(part)));
      if (!fixed) return;
      node.type = "word";
      node.value = fixed;
      return false;
    }
    const sizes = parts.map((part) => length(expression(part)));
    if (sizes.some(Number.isNaN)) return;
    const index = node.value === "clamp"
      ? (sizes[1] < sizes[0] ? 0 : sizes[1] > sizes[2] ? 2 : 1)
      : sizes.indexOf(Math[node.value](...sizes));
    const result = expression(parts[index]);
    if (result.match(/[+-]/g)) {
      node.value = "calc";
      node.nodes = parseValue(result).nodes;
    } else {
      node.type = "word";
      node.value = result;
    }
    return false;
  }).toString();
}

const logical = {
  "padding-inline": ["padding-left", "padding-right"],
  "padding-block": ["padding-top", "padding-bottom"],
  "margin-inline": ["margin-left", "margin-right"],
  "margin-block": ["margin-top", "margin-bottom"],
  "inset-inline": ["left", "right"],
  "inset-block": ["top", "bottom"],
  "inline-size": ["width"],
  "block-size": ["height"],
  "min-inline-size": ["min-width"],
  "max-inline-size": ["max-width"],
  "padding-inline-start": ["padding-left"],
  "padding-inline-end": ["padding-right"],
  "padding-block-start": ["padding-top"],
  "padding-block-end": ["padding-bottom"],
  "margin-inline-start": ["margin-left"],
  "margin-inline-end": ["margin-right"],
};

function expandSelector(selector) {
  const pseudo = selector.nodes.find((node) => [":is", ":where"].includes(node.value));
  if (!pseudo) return [selector.toString()];
  return pseudo.nodes.flatMap((branch) => {
    const next = selector.clone();
    next.nodes[selector.index(pseudo)].replaceWith(...branch.nodes.map((node) => node.clone()));
    return expandSelector(next);
  });
}

function flexSpacing(rule, declarations) {
  const gap = declarations.find((decl) => decl.prop === "gap")?.value;
  const x = declarations.find((decl) => decl.prop === "column-gap")?.value ?? gap;
  const y = declarations.find((decl) => decl.prop === "row-gap")?.value ?? gap;
  const variants = [
    [x, "margin-left", ":not(.flex-col):not(.flex-wrap) > * + *"],
    [y, "margin-top", ".flex-col:not(.flex-wrap) > * + *"],
    [x, "margin-right", ".flex-wrap > *"],
    [y, "margin-bottom", ".flex-wrap > *"],
  ];
  for (const [value, prop, suffix] of variants) {
    if (!value) continue;
    const selector = rule.selectors.flatMap((sel) => [".flex", ".inline-flex"].map((cls) => `${sel}${cls}${suffix}`)).join(",");
    rule.before(postcss.rule({ selector }).append({ prop, value }));
  }
}

export function tizen6Css(css, { supportsFlexGap = false } = {}) {
  const sheet = postcss.parse(css);
  // Vite/Tailwind emits these layers in cascade order. Promote variable defaults
  // normally guarded for Safari/Firefox because M76 does not implement @property either.
  sheet.walkAtRules("layer", (layer) => {
    if (layer.params === "properties") layer.walkAtRules("supports", (guard) => { guard.replaceWith(...guard.nodes); });
    if (layer.nodes) layer.replaceWith(...layer.nodes);
    else layer.remove();
  });
  sheet.walkAtRules("property", (rule) => { rule.remove(); });
  sheet.walkAtRules("container", (rule) => {
    const width = rule.params.match(/\(width\s*>=\s*([\d.]+)rem\)/);
    if (!width) { rule.remove(); return; }
    rule.name = "media";
    // The top navigation leaves the full width; account only for page/panel padding.
    rule.params = `(min-width: ${Number(width[1]) + 8}rem)`;
  });
  sheet.walkAtRules("media", (rule) => {
    rule.params = rule.params
      .replace(/\(width\s*>=\s*([\d.]+(?:px|rem))\)/g, "(min-width: $1)")
      .replace(/\(width\s*<\s*([\d.]+)(px|rem)\)/g, (_, n, unit) => `(max-width: ${Number(n) - 0.01}${unit})`);
  });
  const aspectVideo = sheet.nodes.flatMap((node) => node.nodes ?? [])
    .find((node) => node.type === "decl" && node.prop === "--aspect-video")?.value;
  sheet.walkDecls((decl) => {
    const cappedWidth = decl.prop === "width" && decl.value.match(/^min\(([\d.]+rem),\s*(?:calc\()?([^,]*%[^,]*?)(?:\))?\)$/);
    if (cappedWidth) {
      const [, limit, available] = cappedWidth;
      decl.cloneBefore({ prop: "max-width", value: limit });
      decl.value = available === "100%" ? available : `calc(${available})`;
    }
    if (/\d+dvh\b|\b(?:clamp|min|max)\(/.test(decl.value)) decl.value = lowerSizes(decl.value);
    if (decl.prop === "overflow-wrap" && decl.value === "anywhere") decl.value = "break-word";
    if (decl.prop === "appearance") decl.cloneBefore({ prop: "-webkit-appearance" });
    if (logical[decl.prop]) {
      const parts = parseValue(decl.value).nodes.filter((part) => part.type !== "space").map((part) => parseValue.stringify(part));
      logical[decl.prop].forEach((prop, index) => { decl.cloneBefore({ prop, value: parts[index] ?? parts[0] }); });
      decl.remove();
    }
  });
  const rules = [];
  sheet.walkRules((rule) => { rules.push(rule); });
  for (const rule of rules) {
    if (/:is\(|:where\(/.test(rule.selector)) {
      rule.selector = parseSelector().astSync(rule.selector).nodes.flatMap(expandSelector).join(",");
    }
    rule.selector = rule.selector.replace(/:focus-visible\b/g, ":focus");
    // These ratios are used on single-cell artwork/portrait grids.
    for (const decl of rule.nodes.filter((node) => node.type === "decl" && node.prop === "aspect-ratio")) {
      const ratio = decl.value === "var(--aspect-video)" ? aspectVideo : decl.value;
      const [width, height = 1] = (ratio ?? "").split("/").map(Number);
      if (!width || !height) continue;
      const cell = (suffix) => rule.selectors.map((selector) => `${selector}${suffix}`).join(",");
      rule.before(postcss.rule({ selector: cell("::before") }).append(
        { prop: "content", value: '""' }, { prop: "padding-top", value: `${height / width * 100}%` },
        { prop: "width", value: "100%" }, { prop: "grid-area", value: "1 / 1" },
      ));
      rule.before(postcss.rule({ selector: cell(" > *") }).append({ prop: "grid-area", value: "1 / 1" }));
      if (rule.selector === ".aspect-square") {
        // M76's anonymous button content shrink-wraps percentage-width portraits.
        rule.after(postcss.rule({ selector: "button > .aspect-square.w-full" }).append({
          prop: "width", value: "calc(var(--tv-profile-width) - .9rem - 2px)",
        }));
      }
    }
    const gaps = rule.nodes.filter((node) => node.type === "decl" && /^(gap|row-gap|column-gap)$/.test(node.prop));
    if (gaps.length && !supportsFlexGap) flexSpacing(rule, gaps);
  }
  return sheet.toString();
}
