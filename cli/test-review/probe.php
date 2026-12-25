<?php

/**
 * Loaded before every PHP process of a run of the test review's copy (auto_prepend_file) — probe.cjs says what it is for. The
 * running test comes from the PHPUnit extension below (PHPUnit 10 or later), which writes each result too.
 */

if (!function_exists('__dsp')) {
    final class DevSpecProbe
    {
        public const ALL = 4294967295; // in a plan: every place at once
        public const LIMIT_S = 20; // a broken place can make a loop endless
        public static string $test = '';
        public static int $broken = 0;
        public static ?array $plan = null; // test → the place broken for it; null: the recording run
        /** @var resource|null */
        public static $out = null;
        /** @var array<string, array<int, int>> */
        public static array $seen = [];
        /** @var array<string, int> */
        public static array $numbers = [];
        public static float $since = 0.0;
        public static int $calls = 0;
        public static bool $fenced = false;
        public static bool $child = false; // the process PHPUnit starts for one test (its events come later, in the parent)

        public static function start(string $test): void
        {
            self::$test = $test;
            self::$broken = (int) (self::$plan[$test] ?? 0);
            self::$since = microtime(true);
            self::$calls = 0;
            self::fence();
        }

        /** The test a child process is there for: the first test object that called something marked. */
        public static function find(): void
        {
            foreach (debug_backtrace(DEBUG_BACKTRACE_PROVIDE_OBJECT) as $f) {
                if (($f['object'] ?? null) instanceof PHPUnit\Framework\TestCase) {
                    self::$child = false;
                    self::start(strtr($f['object']->valueObjectForEvents()->id(), "\r\n", '  '));
                    return;
                }
            }
        }

        private static function write(int|string $what): void
        {
            $n = self::$numbers[self::$test] ?? null;
            if ($n === null) {
                $n = self::$numbers[self::$test] = count(self::$numbers);
                fwrite(self::$out, "=$n\t?\t" . self::$test . "\n");
            }
            fwrite(self::$out, is_int($what) ? "$n:$what\n" : "!$n\t$what\n");
        }

        /** What the running test did at a place: 0 ran it · 1, 2 the condition or the answer was yes, no · 3 ran it more than once. */
        public static function note(int $id, int $kind): void
        {
            $had = self::$seen[self::$test][$id] ?? 0;
            if (!($had & 1 << $kind)) {
                self::$seen[self::$test][$id] = $had | 1 << $kind;
                self::write($id * 4 + $kind);
            }
        }

        /** Asked before a program starts (mark.php): written down in the recording run, refused while something is broken. */
        public static function program(string $name): bool
        {
            if (self::$child) {
                self::find();
            }
            if (self::$broken !== 0) {
                throw new Error('dev-spec: refused while the tests are reviewed: ' . $name);
            }
            if (self::$out !== null && self::$test !== '') {
                self::write('start a program (' . $name . ')');
            }
            return false;
        }

        /** From the first test on, nothing is read or written outside these folders; programs are off since the process began. */
        private static function fence(): void
        {
            $roots = (string) getenv('DEV_SPEC_PROBE_ROOTS');
            if (self::$fenced || $roots === '') {
                return;
            }
            self::$fenced = true;
            $all = explode("\n", $roots);
            $mine = explode("\n", (string) getenv('DEV_SPEC_PROBE_MINE')); // the user's home and project: no folder that holds one
            $holds = fn(string $dir, array $of): bool => array_filter($of, fn(string $p): bool => $p !== '' && strncasecmp($p, $dir, strlen($dir)) === 0) !== [];
            foreach (get_included_files() as $f) { // a test library kept elsewhere loads the rest of itself later
                $dir = str_replace('\\', '/', dirname($f)) . '/';
                if (!array_filter($all, fn(string $r): bool => strncasecmp($dir, $r, strlen($r)) === 0) && !$holds($dir, $mine)) {
                    $all[] = $dir;
                }
            }
            ini_set('open_basedir', implode(PATH_SEPARATOR, $all));
        }
    }

    // The clean run says whether the tests use a database: two runs at once would then trip over each other.
    register_shutdown_function(function (): void {
        $results = getenv('DEV_SPEC_PROBE_RESULTS');
        if (!$results || getenv('DEV_SPEC_PROBE_OUT')) {
            return;
        }
        $mysql = function_exists('mysqli_get_client_stats') ? (int) (mysqli_get_client_stats()['connect_success'] ?? 0) : 0;
        $other = preg_grep('~(?:PostgresConnector|SqlServerConnector|Driver/(?:PDO/)?(?:PgSQL|SQLSrv|OCI8?))~i', str_replace('\\', '/', get_included_files()));
        if ($mysql > 0 || $other) {
            file_put_contents($results, json_encode(['', '', 'database']) . "\n", FILE_APPEND);
        }
    });

    (function (): void {
        DevSpecProbe::$child = !str_ends_with((string) ($_SERVER['argv'][0] ?? ''), 'phpunit');
        $out = getenv('DEV_SPEC_PROBE_OUT');
        $plan = getenv('DEV_SPEC_PROBE_PLAN');
        if ($plan) {
            DevSpecProbe::$plan = json_decode((string) file_get_contents($plan), true);
        } elseif ($out) {
            DevSpecProbe::$out = fopen($out . '/hits-' . getmypid() . '-' . bin2hex(random_bytes(4)) . '.txt', 'ab');
        }
    })();

    function __dsp(int $id): bool
    {
        if (DevSpecProbe::$child) {
            DevSpecProbe::find();
        }
        if (DevSpecProbe::$broken !== 0) {
            if ((++DevSpecProbe::$calls & 1023) === 0 && microtime(true) - DevSpecProbe::$since > DevSpecProbe::LIMIT_S) {
                throw new Error('dev-spec: the test did not end with this place broken');
            }
            return DevSpecProbe::$broken === $id || DevSpecProbe::$broken === DevSpecProbe::ALL;
        }
        if (DevSpecProbe::$out !== null) {
            DevSpecProbe::note($id, isset(DevSpecProbe::$seen[DevSpecProbe::$test][$id]) ? 3 : 0);
        }
        return false;
    }

    /** A condition, turned round when its place is broken. */
    function __dsp_if(int $id, bool $v): bool
    {
        $broken = __dsp($id);
        if (DevSpecProbe::$out !== null) {
            DevSpecProbe::note($id, $v ? 1 : 2);
        }
        return $broken ? !$v : $v;
    }

    /** Never broken: a place was reached. */
    function __dsp_at(int $id): bool
    {
        __dsp($id);
        return false;
    }

    /** What a function answers, or that answer changed: of the same kind, and where there was none what its declared type allows. */
    function __dsp_out(int $id, mixed $v, string $type): mixed
    {
        $broken = __dsp($id);
        if (DevSpecProbe::$out !== null) {
            DevSpecProbe::note($id, $v ? 1 : 2);
        }
        if (!$broken || is_object($v) || is_resource($v)) {
            return $v;
        }
        if (is_array($v)) {
            return $v ? array_slice($v, 0, -1, true) : [1];
        }
        if ($v !== null) {
            return is_bool($v) ? !$v : (is_string($v) ? $v . '~' : $v + 1);
        }
        foreach (['bool' => true, 'int' => 1, 'float' => 1.0, 'string' => '~', 'array' => [1]] as $name => $some) {
            if (preg_match('/\\b' . $name . '\\b/', $type)) {
                return $some;
            }
        }
        return $type === '' || $type === 'mixed' ? true : null;
    }

    spl_autoload_register(function (string $class): void {
        if ($class === 'DevSpecProbeExtension') {
            require __DIR__ . '/probe-phpunit.php';
        }
    });
}
