<?php

// The PHPUnit extension of the test review (probe.php loads it when PHPUnit asks for it): which test runs, and each result as it comes.

use PHPUnit\Event\Code\Test as TestCode;
use PHPUnit\Event\Code\TestMethod;
use PHPUnit\Event\Test;
use PHPUnit\Event\TestSuite;
use PHPUnit\Event\TestSuite\TestSuiteForTestClass;
use PHPUnit\Runner\Extension\{Extension, Facade, ParameterCollection};
use PHPUnit\TextUI\Configuration\Configuration;

final class DevSpecProbeExtension implements Extension
{
    /** @var resource */
    private static $log;

    public static function put(TestCode $test, string $status): void
    {
        fwrite(self::$log, json_encode([$test instanceof TestMethod ? $test->file() : '', strtr($test->id(), "\r\n", '  '), $status], JSON_INVALID_UTF8_SUBSTITUTE) . "\n");
    }

    public function bootstrap(Configuration $configuration, Facade $facade, ParameterCollection $parameters): void
    {
        self::$log = fopen((string) getenv('DEV_SPEC_PROBE_RESULTS'), 'ab');
        $facade->registerSubscribers(
            new class implements TestSuite\StartedSubscriber { // what its setUpBeforeClass runs is no test's
                public function notify(TestSuite\Started $event): void
                {
                    if ($event->testSuite() instanceof TestSuiteForTestClass) {
                        DevSpecProbe::$file = $event->testSuite()->file();
                    }
                }
            },
            new class implements Test\PreparationStartedSubscriber {
                public function notify(Test\PreparationStarted $event): void
                {
                    DevSpecProbeExtension::put($event->test(), 'started');
                    DevSpecProbe::start(strtr($event->test()->id(), "\r\n", '  '));
                }
            },
            new class implements Test\PassedSubscriber {
                public function notify(Test\Passed $event): void { DevSpecProbeExtension::put($event->test(), 'passed'); }
            },
            new class implements Test\FailedSubscriber {
                public function notify(Test\Failed $event): void { DevSpecProbeExtension::put($event->test(), 'failed'); }
            },
            new class implements Test\ErroredSubscriber {
                public function notify(Test\Errored $event): void { DevSpecProbeExtension::put($event->test(), 'failed'); }
            },
            new class implements Test\SkippedSubscriber {
                public function notify(Test\Skipped $event): void { DevSpecProbeExtension::put($event->test(), 'skipped'); }
            },
            new class implements Test\MarkedIncompleteSubscriber {
                public function notify(Test\MarkedIncomplete $event): void { DevSpecProbeExtension::put($event->test(), 'skipped'); }
            },
            new class implements Test\PhpWarningTriggeredSubscriber { // what PHP itself refuses, said also where the code hides it with an @
                public function notify(Test\PhpWarningTriggered $event): void
                {
                    if (str_contains($event->message(), 'open_basedir restriction')) {
                        DevSpecProbe::refused("look outside the review's folder");
                    } elseif (preg_match('/allow_url_fopen=0|disabled for security reasons/', $event->message())) {
                        DevSpecProbe::refused('connect (' . $event->message() . ')');
                    }
                }
            },
            new class implements Test\FinishedSubscriber {
                public function notify(Test\Finished $event): void
                {
                    DevSpecProbe::end();
                }
            }
        );
    }
}
