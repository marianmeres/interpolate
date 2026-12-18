import assert from "node:assert/strict";
import { test } from "node:test";
import { interpolate } from "../src/interpolate.ts";

test("no placeholders", () => {
	assert.equal(interpolate("foo", {}), "foo");
});

test("unbraced", () => {
	assert.equal(interpolate("foo $FOO baz", { FOO: "bar" }), "foo bar baz");
	assert.equal(
		interpolate("foo \n$FOO\n baz", { FOO: "bar" }),
		"foo \nbar\n baz"
	);

	// if not found returns itself
	assert.equal(interpolate("foo $FOO baz", {}), "foo $FOO baz");
});

test("braced direct", () => {
	assert.equal(interpolate("foo ${FOO} baz", { FOO: "bar" }), "foo bar baz");
	assert.equal(interpolate("foo ${FOO} baz", {}), "foo  baz");
});

test("default if unset or empty", () => {
	assert.equal(interpolate("foo ${FOO:-bar} baz", {}), "foo bar baz");
	assert.equal(interpolate("foo ${FOO:-bar} baz", { FOO: "" }), "foo bar baz");
});

test("default only if unset", () => {
	assert.equal(interpolate("foo ${FOO-bar} baz", {}), "foo bar baz");
	assert.equal(interpolate("foo ${FOO-bar} baz", { FOO: "" }), "foo  baz");
});

test("error if unset or empty", () => {
	["?", "!"].forEach((c) => {
		assert.throws(() => interpolate(`foo \${FOO:${c}msg} baz`, {}), {
			name: "Error",
			message: "msg",
		});
		assert.throws(() => interpolate(`foo \${FOO:${c}msg} baz`, { FOO: "" }), {
			name: "Error",
			message: "msg",
		});
		// does not throw
		assert.equal(
			interpolate(`foo \${FOO:${c}error} baz`, { FOO: "bar" }),
			"foo bar baz"
		);
	});
});

test("error only if unset", () => {
	["?", "!"].forEach((c) => {
		assert.throws(() => interpolate(`foo \${FOO${c}msg} baz`, {}), {
			name: "Error",
			message: "msg",
		});
		// does not throw
		assert.equal(
			interpolate(`foo \${FOO${c}error} baz`, { FOO: "" }),
			"foo  baz"
		);
		assert.equal(
			interpolate(`foo \${FOO${c}error} baz`, { FOO: "bar" }),
			"foo bar baz"
		);
	});
});

test("replacement if is set and non-empty", () => {
	// ${VAR:+replacement} -> replacement if VAR is set and non-empty, otherwise empty

	// is set non-empty -> replacement
	assert.equal(
		interpolate("foo ${FOO:+replace} baz", { FOO: "bar" }),
		"foo replace baz"
	);

	// is set empty -> empty
	assert.equal(interpolate("foo ${FOO:+replace} baz", { FOO: "" }), "foo  baz");
	// is unset -> empty
	assert.equal(interpolate("foo ${FOO:+replace} baz", {}), "foo  baz");
});

test("replacement if is set", () => {
	// ${VAR+replacement} -> replacement if VAR is set, otherwise empty

	// is set -> replacement
	assert.equal(
		interpolate("foo ${FOO+replace} baz", { FOO: "bar" }),
		"foo replace baz"
	);
	// is set empty -> replacement
	assert.equal(
		interpolate("foo ${FOO+replace} baz", { FOO: "" }),
		"foo replace baz"
	);
	// is unset -> empty
	assert.equal(interpolate("foo ${FOO+replace} baz", {}), "foo  baz");
});

test("uppercase only for unbraced variables", () => {
	// lowercase doesn't match unbraced pattern
	assert.equal(interpolate("foo $bar baz", { bar: "qux" }), "foo $bar baz");
	assert.equal(
		interpolate("foo $camelCase baz", { camelCase: "qux" }),
		"foo $camelCase baz"
	);

	// but works with braced syntax
	assert.equal(interpolate("foo ${bar} baz", { bar: "qux" }), "foo qux baz");
	assert.equal(
		interpolate("foo ${camelCase} baz", { camelCase: "qux" }),
		"foo qux baz"
	);

	// uppercase works for both
	assert.equal(interpolate("foo $BAR baz", { BAR: "qux" }), "foo qux baz");
	assert.equal(interpolate("foo ${BAR} baz", { BAR: "qux" }), "foo qux baz");

	// underscore is allowed
	assert.equal(
		interpolate("foo $FOO_BAR baz", { FOO_BAR: "qux" }),
		"foo qux baz"
	);
	assert.equal(
		interpolate("foo $_FOO baz", { _FOO: "qux" }),
		"foo qux baz"
	);
});

test("multiple placeholders in one string", () => {
	// multiple different variables
	assert.equal(
		interpolate("${A} ${B} ${C}", { A: "one", B: "two", C: "three" }),
		"one two three"
	);

	// same variable multiple times
	assert.equal(
		interpolate("${FOO} and ${FOO} again", { FOO: "bar" }),
		"bar and bar again"
	);

	// mixed syntax
	assert.equal(
		interpolate("$A ${B} $C", { A: "one", B: "two", C: "three" }),
		"one two three"
	);

	// complex example with different operators
	assert.equal(
		interpolate("${A:-default} ${B:+set} ${C}", {
			A: "value",
			B: "val",
			C: "last",
		}),
		"value set last"
	);

	// adjacent placeholders
	assert.equal(interpolate("${A}${B}${C}", { A: "1", B: "2", C: "3" }), "123");

	// no spaces - Note: the 'z' at the end is treated as literal text
	assert.equal(interpolate("x${A}y${B}z", { A: "foo", B: "bar" }), "xfooybarz");
});

test("malformed and edge case syntax", () => {
	// nested braces (not supported - inner ${BAR} gets replaced first)
	assert.equal(
		interpolate("foo ${${BAR}} baz", { BAR: "qux", qux: "nested" }),
		"foo } baz"
	);

	// incomplete placeholder
	assert.equal(interpolate("foo ${BAR baz", {}), "foo ${BAR baz");
	assert.equal(interpolate("foo ${ baz", {}), "foo ${ baz");

	// empty variable name - braces are not matched, treated literally
	assert.equal(interpolate("foo ${} baz", {}), "foo ${} baz");

	// dollar sign without variable
	assert.equal(interpolate("foo $ baz", {}), "foo $ baz");
	assert.equal(interpolate("cost is $5", {}), "cost is $5");

	// special characters in braced names
	// Direct key lookup wins — if the braced content is a literal key of
	// context, it resolves to that value even when it contains operator chars.
	assert.equal(
		interpolate("foo ${my-var} baz", { "my-var": "dash" }),
		"foo dash baz"
	);
	// When the literal key is NOT present, dash still triggers operator parsing.
	assert.equal(interpolate("foo ${FOO-fallback} baz", {}), "foo fallback baz");
	// dots work fine
	assert.equal(
		interpolate("foo ${my.var} baz", { "my.var": "dot" }),
		"foo dot baz"
	);

	// whitespace in variable names (edge case)
	assert.equal(interpolate("foo ${ BAR } baz", {}), "foo  baz");

	// operators with no default/error message
	assert.equal(interpolate("${FOO:-}", {}), "");
	assert.equal(interpolate("${FOO-}", {}), "");
	assert.equal(interpolate("${FOO:+}", { FOO: "x" }), "");
});

test("special characters in values", () => {
	// special regex characters in values shouldn't break
	assert.equal(
		interpolate("${VAR}", { VAR: "$.*+?[]{}()|^\\" }),
		"$.*+?[]{}()|^\\"
	);

	// newlines and tabs in values
	assert.equal(interpolate("${VAR}", { VAR: "line1\nline2" }), "line1\nline2");
	assert.equal(interpolate("${VAR}", { VAR: "tab\there" }), "tab\there");

	// unicode
	assert.equal(interpolate("${VAR}", { VAR: "emoji 🎉" }), "emoji 🎉");
	assert.equal(interpolate("${VAR}", { VAR: "日本語" }), "日本語");
});

test("dollar sign escape ($$)", () => {
	// $$ produces a literal $
	assert.equal(interpolate("$$100", {}), "$100");
	assert.equal(interpolate("cost: $$", {}), "cost: $");
	assert.equal(interpolate("$$$$", {}), "$$");

	// $$ protects an otherwise-interpolatable unbraced name
	assert.equal(interpolate("$$VAR", { VAR: "x" }), "$VAR");

	// $$ protects an otherwise-interpolatable braced name
	assert.equal(interpolate("$${VAR}", { VAR: "x" }), "${VAR}");

	// mixed
	assert.equal(
		interpolate("$$USD ${AMOUNT}", { AMOUNT: "100" }),
		"$USD 100"
	);

	// three $ in a row: first two escape, third interpolates
	assert.equal(interpolate("$$$VAR", { VAR: "x" }), "$x");
});

test("names containing operator characters", () => {
	// Direct key lookup wins over operator parsing
	assert.equal(interpolate("${my-var}", { "my-var": "dash-name" }), "dash-name");
	assert.equal(interpolate("${a:b}", { "a:b": "colon" }), "colon");
	assert.equal(interpolate("${a+b}", { "a+b": "plus" }), "plus");
	assert.equal(interpolate("${a?b}", { "a?b": "quest" }), "quest");

	// When the literal key is absent, operator parsing still applies
	assert.equal(interpolate("${FOO-default}", {}), "default");
	assert.equal(interpolate("${FOO-default}", { FOO: "set" }), "set");
});

test("optional / nullish context", () => {
	// No context argument -> all variables are unset
	assert.equal(interpolate("${VAR:-x}"), "x");
	assert.equal(interpolate("${VAR}"), "");
	assert.equal(interpolate("$VAR"), "$VAR");

	// Explicit null / undefined behave the same
	assert.equal(interpolate("${VAR:-x}", null), "x");
	assert.equal(interpolate("${VAR:-x}", undefined), "x");
});

test("values containing replace-pattern specials are not expanded", () => {
	// String.prototype.replace uses callback mode, so $1 / $& / $$ in
	// replacement values must not be interpreted specially.
	assert.equal(interpolate("${A}", { A: "$1$&$$" }), "$1$&$$");
	assert.equal(interpolate("${A}", { A: "$`$'" }), "$`$'");
});

test("values containing placeholder-like text are not re-interpolated", () => {
	// Substitution happens in a single pass — values are not rescanned.
	assert.equal(interpolate("${A}", { A: "${B}", B: "y" }), "${B}");
	assert.equal(interpolate("${A}", { A: "$B", B: "y" }), "$B");
});

test("colons and other specials inside default / error / replacement values", () => {
	// URL-style defaults with embedded colons
	assert.equal(
		interpolate("${URL:-http://host:8080/path}", {}),
		"http://host:8080/path"
	);
	// Default values may contain dashes, question marks, plus signs
	assert.equal(interpolate("${A:-a-b?c+d}", {}), "a-b?c+d");
	// Error message may contain special characters
	try {
		interpolate("${A:?why? please!}", {});
		throw new Error("should have thrown");
	} catch (e) {
		if (!(e instanceof Error) || e.message !== "why? please!") {
			throw new Error(`unexpected: ${(e as Error).message}`);
		}
	}
});

test("error operator with empty message uses default text", () => {
	try {
		interpolate("${MISSING:?}", {});
		throw new Error("should have thrown");
	} catch (e) {
		if (!(e instanceof Error) || e.message !== "MISSING is not set") {
			throw new Error(`unexpected: ${(e as Error).message}`);
		}
	}
});

test("unbraced variable followed by non-word characters", () => {
	// $VAR terminates at the first non-[A-Z0-9_] character
	assert.equal(interpolate("$VAR-suffix", { VAR: "v" }), "v-suffix");
	assert.equal(interpolate("$VAR.ext", { VAR: "v" }), "v.ext");
	assert.equal(interpolate("$VAR}", { VAR: "v" }), "v}");
});
