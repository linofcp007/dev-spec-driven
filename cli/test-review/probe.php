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
        public static bool $notes = false; // the recording run: which test runs which place
        /** @var array<string, array<int, int>> */
        public static array $seen = [];
        /** @var array<string, int> */
        public static array $numbers = [];
        public static float $since = 0.0;
        public static int $calls = 0;
        public static bool $fenced = false;
        public static int $mailed = 0;
        /** @var list<string> */
        public static array $far = []; // PHP's own kinds of address that are no file of this machine
        public static string $file = ''; // the test class that is being prepared, by its file

        public static function start(string $test): void
        {
            self::$test = $test;
            self::$broken = (int) (self::$plan[$test] ?? 0);
            self::$since = microtime(true);
            self::$calls = 0;
            self::fence();
        }

        private static function write(int|string $what): void
        {
            $n = self::$numbers[self::$test] ?? null;
            if ($n === null) {
                $n = self::$numbers[self::$test] = count(self::$numbers);
                fwrite(self::$out, "=$n\t" . (self::$test === '' && self::$file !== '' ? self::$file : '?') . "\t" . self::$test . "\n");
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

        /** A test is over. error_log() sends mail by itself: its "mail program" (runners.js) only writes that it was called. */
        public static function end(): void
        {
            $f = getenv('DEV_SPEC_PROBE_MAILED');
            if ($f && self::$test !== '') {
                clearstatcache(true, $f);
                $size = (int) @filesize($f);
                if ($size > self::$mailed) {
                    self::$mailed = $size;
                    self::refused('send a mail (error_log)');
                }
            }
            self::$test = '';
            self::$broken = 0;
        }

        /** What this process may not do was asked for: written down, and answered as a failure (the functions below). */
        public static function refused(string $what): bool
        {
            if (self::$out !== null && self::$test !== '') {
                self::write(strtr($what, "\r\n", '  '));
            }
            return false;
        }

        /**
         * proc_open: refused. PHPUnit runs a test in a process of its own with it, and without an answer would end all of them: it gets
         * a process that said nothing, so that one test fails, and is not judged.
         *
         * @return resource|false
         */
        public static function process(mixed &$pipes): mixed
        {
            $trace = debug_backtrace(DEBUG_BACKTRACE_PROVIDE_OBJECT);
            $own = str_starts_with($trace[2]['class'] ?? '', 'PHPUnit\\Util\\PHP\\');
            $was = self::$test;
            foreach ($own && $was === '' ? $trace : [] as $f) { // (PHPUnit says that such a test started only when its process has ended)
                if (($f['object'] ?? null) instanceof PHPUnit\Framework\TestCase) {
                    self::$test = strtr($f['object']->valueObjectForEvents()->id(), "\r\n", '  ');
                    break;
                }
            }
            self::refused('start a program (proc_open)');
            self::$test = $was;
            $pipes = [];
            if (!$own) {
                return false;
            }
            for ($i = 0; $i < 3; $i++) {
                $pipes[$i] = fopen('php://memory', 'w+');
            }
            return fopen('php://memory', 'r');
        }

        /** From the first test on, nothing is read or written outside these folders, or at an address; programs are off since the process began. */
        private static function fence(): void
        {
            $roots = (string) getenv('DEV_SPEC_PROBE_ROOTS');
            if (self::$fenced || $roots === '') {
                return;
            }
            self::$fenced = true;
            foreach (array_intersect(self::$far, stream_get_wrappers()) as $w) {
                stream_wrapper_unregister($w);
                stream_wrapper_register($w, DevSpecNoWay::class); // (said to be no URL: allow_url_fopen is off)
            }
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

    /** An address opened as a file. */
    final class DevSpecNoWay
    {
        /** @var resource|null */
        public $context;

        public function stream_open(string $path, string $mode, int $options, ?string &$opened): bool
        {
            return DevSpecProbe::refused('connect to ' . parse_url($path, PHP_URL_HOST));
        }

        /** @return false */
        public function url_stat(string $path, int $flags): bool
        {
            return false;
        }
    }

    // In a probed run these are off (runners.js: PHP_OFF), and PHP then lets their names be used: every call of them, a package's or
    // WordPress's too, is refused and written down. A name whose extension is not there stays unknown.
    if (getenv('DEV_SPEC_PROBE_OUT')) {
        if (!function_exists('exec')) { function exec($command, &$output = null, &$result_code = null) { $result_code = 1; return DevSpecProbe::refused('start a program (exec)'); } }
        if (!function_exists('system')) { function system($command, &$result_code = null) { $result_code = 1; return DevSpecProbe::refused('start a program (system)'); } }
        if (!function_exists('passthru')) { function passthru($command, &$result_code = null) { $result_code = 1; return DevSpecProbe::refused('start a program (passthru)'); } }
        if (!function_exists('shell_exec')) { function shell_exec($command) { return DevSpecProbe::refused('start a program (shell_exec)'); } }
        if (!function_exists('popen')) { function popen($command, $mode) { return DevSpecProbe::refused('start a program (popen)'); } }
        if (!function_exists('proc_open')) { function proc_open($command, $descriptor_spec, &$pipes, $cwd = null, $env_vars = null, $options = null) { return DevSpecProbe::process($pipes); } }
        if (!function_exists('proc_close')) { function proc_close($process) { return 1; } }
        if (!function_exists('mail')) { function mail($to, $subject, $message, $additional_headers = [], $additional_params = '') { return DevSpecProbe::refused('send a mail'); } }
        if (extension_loaded('mbstring') && !function_exists('mb_send_mail')) { function mb_send_mail($to, $subject, $message, $additional_headers = [], $additional_params = null) { return DevSpecProbe::refused('send a mail'); } }
        if (!function_exists('syslog')) { function syslog($priority, $message) { DevSpecProbe::refused('write in the log of the system'); return true; } }
        if (!function_exists('dl')) { function dl($extension_filename) { return DevSpecProbe::refused('load a library'); } }
        if (extension_loaded('posix') && !function_exists('posix_kill')) { function posix_kill($process_id, $signal) { return DevSpecProbe::refused('stop a program (posix_kill)'); } }
        if (!function_exists('stream_socket_sendto')) { function stream_socket_sendto($socket, $data, $flags = 0, $address = '') { return $address === '' ? fwrite($socket, $data) : DevSpecProbe::refused('send to ' . $address); } }
        if (extension_loaded('ftp') && !function_exists('ftp_connect')) { function ftp_connect($hostname, $port = 21, $timeout = 90) { return DevSpecProbe::refused('connect to ' . $hostname); } }
        if (extension_loaded('ftp') && !function_exists('ftp_ssl_connect')) { function ftp_ssl_connect($hostname, $port = 21, $timeout = 90) { return DevSpecProbe::refused('connect to ' . $hostname); } }
        if (extension_loaded('imap') && !function_exists('imap_open')) { function imap_open($mailbox, $user, $password, $flags = 0, $retries = 0, $options = []) { return DevSpecProbe::refused('open a mailbox'); } }
        if (extension_loaded('imap') && !function_exists('imap_mail')) { function imap_mail($to, $subject, $message, $additional_headers = null, $cc = null, $bcc = null, $return_path = null) { return DevSpecProbe::refused('send a mail'); } }
        if (extension_loaded('ldap') && !function_exists('ldap_connect')) { function ldap_connect($uri = null, $port = 389) { return DevSpecProbe::refused('connect to ' . $uri); } }
        if (extension_loaded('ssh2') && !function_exists('ssh2_connect')) { function ssh2_connect($host, $port = 22, $methods = [], $callbacks = []) { return DevSpecProbe::refused('connect to ' . $host); } }
        if (extension_loaded('sockets') && !function_exists('socket_sendmsg')) { function socket_sendmsg($socket, $message, $flags = 0) { return DevSpecProbe::refused('send a message (socket_sendmsg)'); } }
        if (!function_exists('fsockopen')) { function fsockopen($hostname, $port = -1, &$error_code = null, &$error_message = null, $timeout = null) { $error_message = 'refused'; return DevSpecProbe::refused('connect to ' . $hostname); } }
        if (!function_exists('pfsockopen')) { function pfsockopen($hostname, $port = -1, &$error_code = null, &$error_message = null, $timeout = null) { $error_message = 'refused'; return DevSpecProbe::refused('connect to ' . $hostname); } }
        if (!function_exists('stream_socket_client')) { function stream_socket_client($address, &$error_code = null, &$error_message = null, $timeout = null, $flags = 4, $context = null) { $error_message = 'refused'; return DevSpecProbe::refused('connect to ' . $address); } }
        if (extension_loaded('pcntl') && !function_exists('pcntl_exec')) { function pcntl_exec($path, $args = [], $env_vars = []) { return DevSpecProbe::refused('start a program (pcntl_exec)'); } }
        if (extension_loaded('sockets') && !function_exists('socket_connect')) { function socket_connect($socket, $address, $port = null) { return DevSpecProbe::refused('connect to ' . $address); } }
        if (extension_loaded('sockets') && !function_exists('socket_sendto')) { function socket_sendto($socket, $data, $length, $flags, $address, $port = null) { return DevSpecProbe::refused('send to ' . $address); } }
        if (extension_loaded('curl') && !function_exists('curl_exec')) { function curl_exec($handle) { return DevSpecProbe::refused('connect to ' . parse_url((string) curl_getinfo($handle, CURLINFO_EFFECTIVE_URL), PHP_URL_HOST)); } }
        if (extension_loaded('curl') && !function_exists('curl_multi_exec')) { function curl_multi_exec($multi_handle, &$still_running) { DevSpecProbe::refused('connect (curl_multi_exec)'); throw new Error('dev-spec: refused while the tests are reviewed: curl_multi_exec'); } } // (a client that waits for an answer would wait for ever)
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
        DevSpecProbe::$far = array_values(array_diff(stream_get_wrappers(), ['file', 'php', 'data', 'glob', 'phar', 'zip', 'compress.zlib', 'compress.bzip2', 'compress.zstd']));
        $out = getenv('DEV_SPEC_PROBE_OUT');
        $plan = getenv('DEV_SPEC_PROBE_PLAN');
        if ($plan) {
            DevSpecProbe::$plan = json_decode((string) file_get_contents($plan), true);
        }
        if ($out) { // (with a plan: what a broken place asked for and was refused)
            DevSpecProbe::$notes = !$plan;
            DevSpecProbe::$out = fopen($out . '/hits-' . getmypid() . '-' . bin2hex(random_bytes(4)) . '.txt', 'ab');
        }
    })();

    function __dsp(int $id): bool
    {
        if (DevSpecProbe::$broken !== 0) {
            if ((++DevSpecProbe::$calls & 1023) === 0 && microtime(true) - DevSpecProbe::$since > DevSpecProbe::LIMIT_S) {
                throw new Error('dev-spec: the test did not end with this place broken');
            }
            return DevSpecProbe::$broken === $id || DevSpecProbe::$broken === DevSpecProbe::ALL;
        }
        if (DevSpecProbe::$notes) {
            DevSpecProbe::note($id, isset(DevSpecProbe::$seen[DevSpecProbe::$test][$id]) ? 3 : 0);
        }
        return false;
    }

    /** A condition, turned round when its place is broken. */
    function __dsp_if(int $id, bool $v): bool
    {
        $broken = __dsp($id);
        if (DevSpecProbe::$notes) {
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
        if (DevSpecProbe::$notes) {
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
