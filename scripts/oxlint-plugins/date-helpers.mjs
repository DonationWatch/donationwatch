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
  },
};

export default plugin;
