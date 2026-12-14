import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const CORE_UTILS_DIR = path.resolve(
  import.meta.dirname,
  "../../packages/core/src/utils",
);

/** Names exported by `@donationwatch/core/utils/*`, read once at load time. */
const coreUtilExports = (() => {
  const names = new Set();
  for (const entry of readdirSync(CORE_UTILS_DIR, { recursive: true })) {
    const file = String(entry);
    if (!/\.tsx?$/.test(file) || /\.test\.tsx?$/.test(file)) continue;
    const source = readFileSync(path.join(CORE_UTILS_DIR, file), "utf8");
    for (const match of source.matchAll(
      /^export (?:const|let|function|async function) (\w+)/gm,
    )) {
      names.add(match[1]);
    }
  }
  return names;
})();

const isFunctionNode = (node) =>
  node?.type === "ArrowFunctionExpression" ||
  node?.type === "FunctionExpression";

const unwrap = (node) => {
  let current = node;
  while (
    current &&
    (current.type === "TSNonNullExpression" ||
      current.type === "ChainExpression" ||
      current.type === "ParenthesizedExpression")
  ) {
    current = current.expression;
  }
  return current;
};

const isLiteral = (node, value) =>
  node?.type === "Literal" && node.value === value;

const isIsoDateLength = (node) =>
  isLiteral(node, 10) ||
  (node?.type === "MemberExpression" &&
    !node.computed &&
    node.property.type === "Identifier" &&
    node.property.name === "length" &&
    node.object.type === "Literal" &&
    typeof node.object.value === "string" &&
    node.object.value.length === 10);

const isMethodCall = (node, names) => {
  const target = unwrap(node);
  return (
    target?.type === "CallExpression" &&
    target.callee.type === "MemberExpression" &&
    !target.callee.computed &&
    target.callee.property.type === "Identifier" &&
    names.includes(target.callee.property.name)
  );
};

const isToIsoStringCall = (node) => isMethodCall(node, ["toISOString"]);

const isDonationDateAccess = (node) => {
  const target = unwrap(node);
  return (
    target?.type === "MemberExpression" &&
    target.computed &&
    target.property.type === "MemberExpression" &&
    !target.property.computed &&
    target.property.object.type === "Identifier" &&
    target.property.object.name === "DonationField" &&
    target.property.property.type === "Identifier" &&
    target.property.property.name === "Date"
  );
};

/**
 * The name a value is read from: `month`, `parts.month`,
 * `month.padStart(2, "0")`, `String(month).padStart(2, "0")` -> "month".
 */
const valueName = (node) => {
  const target = unwrap(node);
  if (target?.type === "Identifier") return target.name;
  if (
    target?.type === "MemberExpression" &&
    !target.computed &&
    target.property.type === "Identifier"
  ) {
    return target.property.name;
  }
  if (isMethodCall(target, ["padStart", "toString", "trim"])) {
    return valueName(target.callee.object);
  }
  if (
    target?.type === "CallExpression" &&
    target.callee.type === "Identifier" &&
    target.callee.name === "String" &&
    target.arguments.length === 1
  ) {
    return valueName(target.arguments[0]);
  }
  return undefined;
};

const MONTH_NAME = /^(m|mm|month\w*)$/i;

const plugin = {
  meta: {
    name: "donationwatch",
  },
  rules: {
    "prefer-to-iso-date": {
      meta: {
        type: "suggestion",
        docs: {
          description:
            "Use toIsoDate() from @donationwatch/core/utils/date instead of slicing toISOString().",
        },
        messages: {
          useHelper:
            "Use toIsoDate() from @donationwatch/core/utils/date instead of slicing toISOString().",
        },
      },
      create(context) {
        return {
          CallExpression(node) {
            if (
              isMethodCall(node, ["slice", "substring"]) &&
              node.arguments.length === 2 &&
              isToIsoStringCall(node.callee.object) &&
              isLiteral(node.arguments[0], 0) &&
              isIsoDateLength(node.arguments[1])
            ) {
              context.report({ node, messageId: "useHelper" });
            }
          },
          MemberExpression(node) {
            const obj = unwrap(node.object);
            if (
              node.computed &&
              isLiteral(node.property, 0) &&
              isMethodCall(obj, ["split"]) &&
              obj.arguments.length >= 1 &&
              isLiteral(obj.arguments[0], "T") &&
              isToIsoStringCall(obj.callee.object)
            ) {
              context.report({ node, messageId: "useHelper" });
            }
          },
        };
      },
    },
    "prefer-donation-year": {
      meta: {
        type: "suggestion",
        docs: {
          description:
            "Use donationYear() from @donationwatch/core/utils/date instead of slicing DonationField.Date.",
        },
        messages: {
          useHelper:
            "Use donationYear() from @donationwatch/core/utils/date instead of slicing DonationField.Date.",
        },
      },
      create(context) {
        return {
          CallExpression(node) {
            if (
              isMethodCall(node, ["slice", "substring"]) &&
              node.arguments.length === 2 &&
              isDonationDateAccess(node.callee.object) &&
              isLiteral(node.arguments[0], 0) &&
              isLiteral(node.arguments[1], 4)
            ) {
              context.report({ node, messageId: "useHelper" });
            }
          },
        };
      },
    },
    "prefer-replace-all": {
      meta: {
        type: "problem",
        docs: {
          description:
            "replace() with a string only replaces the first match; use replaceAll().",
        },
        messages: {
          useReplaceAll:
            'replace("{{search}}", …) only replaces the first "{{search}}". Use replaceAll().',
        },
      },
      create(context) {
        return {
          CallExpression(node) {
            const search = node.arguments[0];
            if (
              isMethodCall(node, ["replace"]) &&
              search?.type === "Literal" &&
              typeof search.value === "string" &&
              search.value.length === 1
            ) {
              context.report({
                node,
                messageId: "useReplaceAll",
                data: { search: search.value },
              });
            }
          },
        };
      },
    },
    "no-manual-iso-date": {
      meta: {
        type: "suggestion",
        docs: {
          description:
            "Build dates with formatIsoDate() or parseDmyDate() from @donationwatch/core/utils/date.",
        },
        messages: {
          useHelper:
            "Use formatIsoDate() or parseDmyDate() from @donationwatch/core/utils/date: they pad and check the date.",
        },
      },
      create(context) {
        return {
          TemplateLiteral(node) {
            const quasis = node.quasis.map((quasi) => quasi.value.cooked);
            if (
              node.expressions.length === 3 &&
              /^\d*$/.test(quasis[0]) &&
              quasis[1] === "-" &&
              quasis[2] === "-" &&
              quasis[3] === "" &&
              MONTH_NAME.test(valueName(node.expressions[1]) ?? "")
            ) {
              context.report({ node, messageId: "useHelper" });
            }
          },
        };
      },
    },
    "no-local-copy-of-shared-helper": {
      meta: {
        type: "suggestion",
        docs: {
          description:
            "Import a helper from @donationwatch/core/utils instead of defining a local function with the same name.",
        },
        messages: {
          useShared:
            '"{{name}}" is exported by @donationwatch/core/utils. Import it, or rename the local function if it does something else.',
        },
      },
      create(context) {
        const filename = context.filename ?? context.getFilename();
        if (filename.startsWith(CORE_UTILS_DIR + path.sep)) return {};

        const check = (id) => {
          if (id?.type === "Identifier" && coreUtilExports.has(id.name)) {
            context.report({
              node: id,
              messageId: "useShared",
              data: { name: id.name },
            });
          }
        };
        return {
          FunctionDeclaration(node) {
            check(node.id);
          },
          VariableDeclarator(node) {
            if (isFunctionNode(unwrap(node.init))) check(node.id);
          },
        };
      },
    },
    "prefer-escape-html": {
      meta: {
        type: "suggestion",
        docs: {
          description:
            "Use escapeHtml() from @donationwatch/core/utils/string instead of escaping HTML by hand.",
        },
        messages: {
          useHelper:
            "Use escapeHtml() from @donationwatch/core/utils/string instead of escaping HTML by hand.",
        },
      },
      create(context) {
        const filename = context.filename ?? context.getFilename();
        if (filename.endsWith(path.join("core", "src", "utils", "string.ts"))) {
          return {};
        }
        return {
          CallExpression(node) {
            const [search, replacement] = node.arguments;
            const searchesAmpersand =
              isLiteral(search, "&") || search?.regex?.pattern === "&";
            if (
              isMethodCall(node, ["replace", "replaceAll"]) &&
              searchesAmpersand &&
              isLiteral(replacement, "&amp;")
            ) {
              context.report({ node, messageId: "useHelper" });
            }
          },
        };
      },
    },
    "prefer-sum-by": {
      meta: {
        type: "suggestion",
        docs: {
          description:
            "Use sumBy() or numbersSum() from @donationwatch/core/utils/math instead of reduce((acc, x) => acc + ..., 0).",
        },
        messages: {
          useHelper:
            "Use sumBy() or numbersSum() from @donationwatch/core/utils/math instead of a summing reduce().",
        },
      },
      create(context) {
        /** The expression a callback returns, if its body is that simple. */
        const returned = (fn) => {
          if (fn.body.type !== "BlockStatement") return fn.body;
          const [statement] = fn.body.body;
          return fn.body.body.length === 1 &&
            statement.type === "ReturnStatement"
            ? statement.argument
            : undefined;
        };
        return {
          CallExpression(node) {
            const [callback, initial] = node.arguments;
            const fn = unwrap(callback);
            if (
              !isMethodCall(node, ["reduce"]) ||
              !isLiteral(initial, 0) ||
              !isFunctionNode(fn) ||
              fn.params[0]?.type !== "Identifier"
            ) {
              return;
            }
            const body = unwrap(returned(fn));
            if (
              body?.type === "BinaryExpression" &&
              body.operator === "+" &&
              unwrap(body.left)?.type === "Identifier" &&
              unwrap(body.left).name === fn.params[0].name
            ) {
              context.report({ node, messageId: "useHelper" });
            }
          },
        };
      },
    },
    "no-get-full-year": {
      meta: {
        type: "problem",
        docs: {
          description:
            "Use currentYear() from @donationwatch/core/utils/date: getFullYear() uses local time, toIsoDate() uses UTC.",
        },
        messages: {
          useHelper:
            "getFullYear() uses local time and can disagree with toIsoDate() around New Year. Use currentYear() from @donationwatch/core/utils/date, or getUTCFullYear().",
        },
      },
      create(context) {
        return {
          CallExpression(node) {
            if (isMethodCall(node, ["getFullYear"])) {
              context.report({ node, messageId: "useHelper" });
            }
          },
        };
      },
    },
    "prefer-year-only-date": {
      meta: {
        type: "suggestion",
        docs: {
          description:
            "Use isYearOnlyDate() from @donationwatch/core/utils/date instead of checking the length of DonationField.Date.",
        },
        messages: {
          useHelper:
            "Use isYearOnlyDate() from @donationwatch/core/utils/date instead of checking the length of DonationField.Date.",
        },
      },
      create(context) {
        const isDateLength = (node) => {
          const target = unwrap(node);
          return (
            target?.type === "MemberExpression" &&
            !target.computed &&
            target.property.type === "Identifier" &&
            target.property.name === "length" &&
            isDonationDateAccess(target.object)
          );
        };
        return {
          BinaryExpression(node) {
            if (
              ["===", "!==", "==", "!="].includes(node.operator) &&
              ((isDateLength(node.left) && isLiteral(node.right, 4)) ||
                (isLiteral(node.left, 4) && isDateLength(node.right)))
            ) {
              context.report({ node, messageId: "useHelper" });
            }
          },
        };
      },
    },
    "no-raw-intl": {
      meta: {
        type: "suggestion",
        docs: {
          description:
            "Create Intl formatters in @donationwatch/core/utils/formatter, cached with createIntlCache().",
        },
        messages: {
          useFormatter:
            "Do not create Intl.{{name}} here. Add or reuse a cached formatter in @donationwatch/core/utils/formatter.",
        },
      },
      create(context) {
        return {
          NewExpression(node) {
            const callee = unwrap(node.callee);
            if (
              callee?.type === "MemberExpression" &&
              !callee.computed &&
              callee.object.type === "Identifier" &&
              callee.object.name === "Intl" &&
              callee.property.type === "Identifier"
            ) {
              context.report({
                node,
                messageId: "useFormatter",
                data: { name: callee.property.name },
              });
            }
          },
        };
      },
    },
  },
};

export default plugin;
