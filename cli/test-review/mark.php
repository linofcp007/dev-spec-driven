<?php

/**
 * Marks PHP files of the test review's copy, read by the project's own PHP (cli/test-review/runners.js starts it): argv[1] is a JSON
 * file {root, files, first} → {places, bad} on stdout. Every function asks \__dsp(id) first and gives the empty answer of its
 * declared return type at once when that says yes; one with no safe empty answer is only seen running. What it returns can be
 * changed (\__dsp_out: "answer"), the condition of an `if` or a `? :` inside a function turned round (\__dsp_if), and each side of its
 * `&&` and `||` and each number told apart ("value"). A `case`, a `catch`, an arm of a `match` and the other side of `??` are only
 * reached ("path": \__dsp_at). A line stays a line. proc_open asks DevSpecProbe::program first (the fence: probe.php), in the
 * packages too: it is the one way to start a program that can't be off, for PHPUnit's own needs it to run a test in a process of its own.
 */

const DSP_PROGRAMS = ['proc_open'];

$in = json_decode((string) file_get_contents($argv[1]), true);
$id = $in['first'];
$places = [];
$bad = [];

// The statement that gives a declared type's empty answer, or null: none that is safe.
function dsp_empty(string $type): ?string
{
    $t = strtolower($type);
    if ($t === '' || $t[0] === '?' || $t === 'mixed' || preg_match('/(^|\|)null($|\|)/', $t)) {
        return 'return null;';
    }
    $plain = ['void' => 'return;', 'array' => 'return [];', 'iterable' => 'return [];', 'string' => "return '';", 'int' => 'return 0;', 'float' => 'return 0.0;', 'bool' => 'return false;', 'false' => 'return false;', 'true' => 'return true;'];
    foreach (explode('|', $t) as $one) {
        if (isset($plain[$one])) {
            return $plain[$one];
        }
    }
    return null; // an object, never, static, self
}

/** @return array{0: string, 1: list<array{id: int, kind: string, name: string, line: int}>} the marked text and its places */
function dsp_mark(string $src, int &$id, bool $fenceOnly = false): array
{
    $tk = PhpToken::tokenize($src, TOKEN_PARSE);
    $n = count($tk);
    foreach ($tk as $t) { // the words of a string or a page are never read as code: "$name: $value;" ends nothing
        if ($t->is([T_ENCAPSED_AND_WHITESPACE, T_INLINE_HTML])) {
            $t->text = "\0";
        }
    }
    $edits = [];
    $places = [];
    $class = '';
    $classEnd = -1;
    // the functions being read: [name, the place of its }, its declared type | null, the id of its answer]; `new class {…}` in one: [2] is false
    $open = [];
    $still = -1; // up to here a number must stay as it is written: a default, a static's first value
    $step = function (int $i, int $by) use ($tk, $n): int { // the next token that is code
        do {
            $i += $by;
        } while ($i >= 0 && $i < $n && $tk[$i]->is([T_WHITESPACE, T_COMMENT, T_DOC_COMMENT]));
        return $i;
    };
    $close = function (int $i) use ($tk, $n): int { // the token that closes the bracket at $i
        $a = $tk[$i]->text;
        $b = ['(' => ')', '{' => '}', '[' => ']'][$a];
        for ($deep = 0; $i < $n; $i++) {
            if ($tk[$i]->text === $a || ($a === '{' && $tk[$i]->is([T_CURLY_OPEN, T_DOLLAR_OPEN_CURLY_BRACES]))) {
                $deep++;
            } elseif ($tk[$i]->text === $b && --$deep === 0) {
                return $i;
            }
        }
        return $n;
    };
    $text = fn(int $i): string => $i >= 0 && $i < $n ? $tk[$i]->text : '';
    // where the expression that ends before $i (a `?`) begins: after what binds less than it does; -1: not found
    $begin = function (int $i) use ($tk, $step): int {
        $low = [T_DOUBLE_ARROW, T_RETURN, T_ECHO, T_PRINT, T_YIELD, T_YIELD_FROM, T_THROW, T_CASE, T_LOGICAL_AND, T_LOGICAL_OR, T_LOGICAL_XOR, T_OPEN_TAG, T_OPEN_TAG_WITH_ECHO, T_ELSE, T_ELLIPSIS, T_INCLUDE,
            T_INCLUDE_ONCE, T_REQUIRE, T_REQUIRE_ONCE, T_PLUS_EQUAL, T_MINUS_EQUAL, T_MUL_EQUAL, T_DIV_EQUAL, T_CONCAT_EQUAL, T_MOD_EQUAL, T_AND_EQUAL, T_OR_EQUAL, T_XOR_EQUAL, T_SL_EQUAL, T_SR_EQUAL, T_POW_EQUAL, T_COALESCE_EQUAL];
        for ($k = $step($i, -1), $first = $i; $k >= 0; $k = $step($k, -1)) {
            if ($tk[$k]->is($low) || in_array($tk[$k]->text, ['=', ',', '(', '[', '{', '}', ';', ':', '?'], true)) {
                return $first;
            }
            if (in_array($tk[$k]->text, [')', ']'], true)) {
                for ($deep = 0; $k >= 0; $k--) {
                    $c = $tk[$k]->text;
                    $deep += $c === ')' || $c === ']' ? 1 : ($c === '(' || $c === '[' || $tk[$k]->is(T_ATTRIBUTE) ? -1 : 0);
                    if ($deep === 0) {
                        break;
                    }
                }
            } elseif ($tk[$k]->text === '"' || $tk[$k]->is(T_END_HEREDOC)) {
                for ($quote = $tk[$k--]->text === '"'; $k >= 0 && !($quote ? $tk[$k]->text === '"' : $tk[$k]->is(T_START_HEREDOC)); $k--);
            }
            $first = $k;
        }
        return -1;
    };
    $ends = function (int $k, array $at) use ($tk, $n, $close): int { // the first of these texts from $k on, outside brackets
        for (; $k < $n && !in_array($tk[$k]->text, $at, true) && !$tk[$k]->is(T_CLOSE_TAG); $k++) {
            if (in_array($tk[$k]->text, ['(', '[', '{'], true)) {
                $k = $close($k);
            }
        }
        return $k;
    };
    $reached = function (int $a, int $end, string $owner) use (&$places, &$edits, &$id, $tk): void { // the expression from $a to before $end
        $places[] = ['id' => ++$id, 'kind' => 'path', 'name' => $owner, 'line' => $tk[$a]->line];
        $edits[] = [$tk[$a]->pos, "(\\__dsp_at($id)?:(", false];
        $edits[] = [$tk[$end]->pos, '))', true];
    };
    for ($i = 0; $i < $n; $i++) {
        $t = $tk[$i];
        while ($open && $i > end($open)[1]) {
            array_pop($open);
        }
        $owner = $open ? end($open)[0] : '';
        $inside = $open && end($open)[2] !== false;
        if ($t->is([T_STRING, T_NAME_FULLY_QUALIFIED]) && in_array(strtolower(ltrim($t->text, '\\')), DSP_PROGRAMS, true) && $text($step($i, 1)) === '(') {
            $before = $step($i, -1);
            if ($before < 0 || !$tk[$before]->is([T_OBJECT_OPERATOR, T_NULLSAFE_OBJECT_OPERATOR, T_DOUBLE_COLON, T_FUNCTION, T_NEW])) {
                $edits[] = [$t->pos, "(\\DevSpecProbe::program('" . ltrim($t->text, '\\') . "')?:", false];
                $edits[] = [$tk[$close($step($i, 1))]->pos + 1, ')', true];
            }
        }
        if ($fenceOnly) {
            continue;
        }
        if ($t->is([T_CLASS, T_TRAIT, T_ENUM, T_INTERFACE])) {
            $k = $step($i, 1);
            $before = $step($i, -1);
            if ($k < $n && $tk[$k]->is(T_STRING) && !($before >= 0 && $tk[$before]->is([T_DOUBLE_COLON, T_NEW]))) {
                $class = $tk[$k]->text;
                while ($k < $n && $text($k) !== '{') {
                    $k++;
                }
                $classEnd = $close($k);
            } elseif ($open && $t->is(T_CLASS) && !$tk[$before]->is(T_DOUBLE_COLON)) {
                for ($k = $i; $k < $n && $text($k) !== '{'; $k++) {
                    $k = $text($k) === '(' ? $close($k) : $k;
                }
                $open[] = [$owner, $close($k), false, 0];
            }
        } elseif ($t->is(T_FUNCTION)) {
            $before = $step($i, -1);
            if ($before >= 0 && $tk[$before]->is(T_USE)) {
                continue; // use function …
            }
            $k = $step($i, 1);
            $byRef = $text($k) === '&';
            $k = $byRef ? $step($k, 1) : $k;
            $name = $text($k) !== '(' ? $text($k) : '';
            $k = $name !== '' ? $step($k, 1) : $k;
            if ($text($k) !== '(') {
                continue;
            }
            $k = $step($close($k), 1);
            if ($k < $n && $tk[$k]->is(T_USE)) {
                $k = $step($close($step($k, 1)), 1);
            }
            $type = '';
            if ($text($k) === ':') {
                for ($k = $step($k, 1); $k < $n && $text($k) !== '{' && $text($k) !== ';'; $k = $step($k, 1)) {
                    $type .= $text($k);
                }
            }
            if ($text($k) !== '{') {
                continue; // abstract, an interface's
            }
            $end = $close($k);
            $still = $k;
            $lazy = false;
            for ($q = $k; $q < $end && !$lazy; $q++) { // a yield of its own, not of a function inside it
                if ($tk[$q]->is(T_FUNCTION)) {
                    while ($q < $end && $text($q) !== '{') {
                        $q = $text($q) === '(' ? $close($q) + 1 : $q + 1;
                    }
                    $q = $close($q);
                } elseif ($tk[$q]->is(T_FN)) {
                    $q = $ends($q, [')', ']', '}', ',', ';']) - 1;
                } else {
                    $lazy = $tk[$q]->is([T_YIELD, T_YIELD_FROM]);
                }
            }
            $full = $name === '' ? $owner : ($i < $classEnd && !$open ? $class . '::' : '') . $name;
            $empty = $byRef ? null : ($lazy || in_array(strtolower($name), ['__construct', '__destruct', '__clone'], true) ? 'return;' : dsp_empty($type));
            $places[] = ['id' => ++$id, 'kind' => $empty === null ? 'seen' : ($name === '' ? 'inner' : 'fn'), 'name' => $full, 'line' => $t->line];
            $edits[] = [$tk[$k]->pos + 1, $empty === null ? "\\__dsp($id);" : "if(\\__dsp($id))$empty", false];
            $open[] = [$full, $end, $name === '' || $empty === null || $empty === 'return;' ? null : strtolower($type), 0];
        } elseif ($inside && $t->is([T_IF, T_ELSEIF]) && $text($k = $step($i, 1)) === '(') {
            $places[] = ['id' => ++$id, 'kind' => 'if', 'name' => $owner, 'line' => $t->line];
            $edits[] = [$tk[$k]->pos + 1, "\\__dsp_if($id,(bool)(", false];
            $edits[] = [$tk[$end = $close($k)]->pos, '))', true];
            $cuts = [];
            for ($q = $step($k, 1); $q < $end; $q = $step($q, 1)) {
                if (in_array($tk[$q]->text, ['(', '[', '{'], true)) {
                    $q = $close($q);
                } elseif ($tk[$q]->is([T_BOOLEAN_AND, T_BOOLEAN_OR])) {
                    $cuts[] = $q;
                } elseif ($tk[$q]->is([T_COALESCE, T_LOGICAL_AND, T_LOGICAL_OR, T_LOGICAL_XOR, T_FN, T_FUNCTION]) || in_array($tk[$q]->text, ['?', '='], true)) {
                    $cuts = []; // it binds the sides in its own way
                    break;
                }
            }
            foreach ($cuts ? [$k, ...$cuts] : [] as $c => $from) {
                $a = $step($from, 1);
                $places[] = ['id' => ++$id, 'kind' => 'value', 'name' => $owner, 'line' => $tk[$a]->line];
                $edits[] = [$tk[$a]->pos, "\\__dsp_if($id,(bool)(", false];
                $edits[] = [$tk[$cuts[$c] ?? $end]->pos, '))', true];
            }
        } elseif ($inside && $t->is(T_RETURN) && end($open)[2] !== null && $text($k = $step($i, 1)) !== ';' && $k < $n && !$tk[$k]->is(T_CLOSE_TAG)) {
            for ($q = $k; $q < $n && $tk[$q]->text !== ';' && !$tk[$q]->is(T_CLOSE_TAG); $q++) {
                if (in_array($tk[$q]->text, ['(', '[', '{'], true)) {
                    $q = $close($q);
                }
            }
            $f = array_key_last($open);
            if ($q < $n) {
                if (!$open[$f][3]) {
                    $places[] = ['id' => $open[$f][3] = ++$id, 'kind' => 'answer', 'name' => $owner, 'line' => $t->line];
                }
                $edits[] = [$tk[$k]->pos, '\\__dsp_out(' . $open[$f][3] . ',(', false];
                $edits[] = [$tk[$q]->pos, "),'" . str_replace("'", '', addslashes($open[$f][2])) . "')", true];
            }
        } elseif ($inside && $i > $still && $t->text === '?' && $text($step($i, 1)) !== ':' && ($before = $step($i, -1)) >= 0
            && ($tk[$before]->is([T_VARIABLE, T_STRING, T_NAME_QUALIFIED, T_NAME_FULLY_QUALIFIED, T_LNUMBER, T_DNUMBER, T_CONSTANT_ENCAPSED_STRING]) || in_array($tk[$before]->text, [')', ']', '"'], true))) {
            if (($a = $begin($i)) >= 0 && $a < $i) {
                $places[] = ['id' => ++$id, 'kind' => 'if', 'name' => $owner, 'line' => $tk[$a]->line];
                $edits[] = [$tk[$a]->pos, "\\__dsp_if($id,(bool)(", false];
                $edits[] = [$t->pos, '))', true];
            }
        } elseif ($inside && $i > $still && $t->is(T_COALESCE)) {
            if (($end = $ends($a = $step($i, 1), [')', ']', '}', ',', ';', ':', '?', '=>', 'and', 'or', 'xor', 'as'])) < $n) {
                $reached($a, $end, $owner);
            }
        } elseif ($inside && $t->is([T_CASE, T_DEFAULT, T_CATCH]) && ($text($step($i, 1)) !== '=>')) {
            $k = $t->is(T_CATCH) ? $step($close($step($i, 1)), 1) : $ends($i, [':', ';', '=>']);
            if (in_array($text($k), ['{', ':', ';'], true)) {
                $places[] = ['id' => ++$id, 'kind' => 'path', 'name' => $owner, 'line' => $t->line];
                $edits[] = [$tk[$k]->pos + 1, "\\__dsp_at($id);", false];
            }
        } elseif ($inside && $t->is(T_MATCH) && $text($k = $step($i, 1)) === '(' && $text($k = $step($close($k), 1)) === '{') {
            for ($last = $close($k), $k = $step($k, 1); $k < $last; $k = $step($k, 1)) {
                if (in_array($text($k), ['(', '[', '{'], true)) {
                    $k = $close($k);
                } elseif ($tk[$k]->is(T_DOUBLE_ARROW)) {
                    $a = $step($k, 1);
                    $reached($a, $k = min($last, $ends($a, [',', '}'])), $owner);
                }
            }
        } elseif ($inside && $t->is(T_ATTRIBUTE)) { // its numbers are constants
            for ($still = max($still, $i), $deep = 1; $still < $n && $deep;) {
                $deep += $tk[++$still]->text === '[' || $tk[$still]->is(T_ATTRIBUTE) ? 1 : ($tk[$still]->text === ']' ? -1 : 0);
            }
        } elseif ($inside && $t->is(T_FN)) {
            $still = max($still, $close($step($i, 1)));
        } elseif ($inside && $t->is(T_STATIC) && $tk[$step($i, 1)]->is(T_VARIABLE)) {
            for ($still = max($still, $i); $still < $n && $tk[$still]->text !== ';';) {
                $still++;
            }
        } elseif ($inside && $i > $still && $t->is([T_LNUMBER, T_DNUMBER]) && $t->text !== '0' && $t->text !== '1' && !$tk[$step($i, -1)]->is([T_BREAK, T_CONTINUE])) {
            $places[] = ['id' => ++$id, 'kind' => 'value', 'name' => $owner, 'line' => $t->line];
            $edits[] = [$t->pos, '(', false];
            $edits[] = [$t->pos + strlen($t->text), "+(\\__dsp($id)?1:0))", true];
        }
    }
    if (!$edits) {
        return [$src, []];
    }
    // at one place: first what closes there, the inner one (found later) before the outer; then what opens, in order
    $order = array_keys($edits);
    usort($order, fn(int $a, int $b): int => $edits[$a][0] <=> $edits[$b][0] ?: ($edits[$a][2] !== $edits[$b][2] ? $edits[$b][2] <=> $edits[$a][2] : ($edits[$a][2] ? $b <=> $a : $a <=> $b)));
    $out = '';
    $at = 0;
    foreach ($order as $k) {
        [$pos, $s] = $edits[$k];
        $out .= substr($src, $at, $pos - $at) . $s;
        $at = $pos;
    }
    return [$out . substr($src, $at), $places];
}

foreach ($in['files'] as $f) {
    $file = $in['root'] . '/' . $f;
    $first = $id;
    try {
        [$out, $found] = dsp_mark((string) file_get_contents($file), $id);
        PhpToken::tokenize($out, TOKEN_PARSE); // still PHP, or the file is left as it was
    } catch (Throwable $e) {
        $bad[] = $f;
        $id = $first;
        continue;
    }
    if ($out !== '') {
        file_put_contents($file, $out);
        foreach ($found as $p) {
            $places[] = $p + ['file' => $f];
        }
    }
}
$skip = array_map(fn(string $s): string => str_replace('\\', '/', $s), $in['skip'] ?? []); // marked above
foreach ($in['packages'] as $dir) { // the packages that start programs (not PHPUnit's own)
    $all = new RecursiveIteratorIterator(new RecursiveCallbackFilterIterator(
        new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS),
        fn(SplFileInfo $e): bool => !$e->isLink() && !in_array(str_replace('\\', '/', $e->getPathname()), $skip, true) && ($e->isDir() ? !in_array($e->getFilename(), ['phpunit', 'sebastian', 'node_modules'], true) : $e->getExtension() === 'php')
    ));
    foreach ($all as $file) {
        $src = (string) file_get_contents($file->getPathname());
        if (!preg_match('~\b(?:' . implode('|', DSP_PROGRAMS) . ')\s*\(~i', $src)) {
            continue;
        }
        try {
            [$out] = dsp_mark($src, $id, true);
            PhpToken::tokenize($out, TOKEN_PARSE);
            file_put_contents($file->getPathname(), $out);
        } catch (Throwable $e) {
            continue; // left as it is
        }
    }
}
echo json_encode(['places' => $places, 'bad' => $bad], JSON_INVALID_UTF8_SUBSTITUTE);
