
// dev-spec's test review: added to every crate root of the COPY (cli/test-review/mark-rust.js), never to the project.
// The thread's name is the test that runs. A plan line: <test program>\t<test>\t<id>.
#[doc(hidden)]
#[allow(dead_code, unused, clippy::all)]
pub(crate) fn __dsp(id: u32) -> bool {
    use std::cell::RefCell;
    thread_local! { static SEEN: RefCell<Vec<u64>> = const { RefCell::new(Vec::new()) }; }
    if __dsp_fence::on().plan.is_some() { let b = __dsp_fence::broken(); return b == id as i64 || b == 4294967295; }
    let _ = SEEN.try_with(|s| {
        let Ok(mut s) = s.try_borrow_mut() else { return };
        let (w, b) = (id as usize / 64, 1u64 << (id % 64));
        if s.len() <= w { s.resize(w + 1, 0); }
        if s[w] & b == 0 { s[w] |= b; __dsp_fence::note("", &id.to_string()); }
    });
    false
}
#[doc(hidden)]
#[allow(dead_code, unused, clippy::all)]
pub(crate) mod __dsp_fence {
    use std::{cell::{Cell, RefCell}, fs, io, io::Write, path::{Component, Path, PathBuf}, process, sync::{Mutex, Once, OnceLock}, thread, time::{Duration, Instant}};
    pub(crate) struct On { pub out: Option<String>, pub root: Option<PathBuf>, pub plan: Option<Vec<(String, String, i64)>>, pub exe: String, pub wait: u64 }
    pub(crate) fn on() -> &'static On {
        static ON: OnceLock<On> = OnceLock::new();
        ON.get_or_init(|| {
            let var = |k: &str| std::env::var(k).ok().filter(|s| !s.is_empty());
            let plan = var("DEV_SPEC_PROBE_PLAN").and_then(|p| fs::read_to_string(p).ok()).map(|t| t.lines().filter_map(|l| {
                let mut s = l.split('\t');
                Some((s.next()?.to_string(), s.next()?.to_string(), s.next()?.parse().ok()?))
            }).collect());
            let exe = std::env::current_exe().ok().and_then(|p| p.file_stem().map(|s| s.to_string_lossy().into_owned())).unwrap_or_default();
            let wait = var("DEV_SPEC_PROBE_WAITS").and_then(|p| fs::read_to_string(p).ok()).and_then(|t| t.lines().find_map(|l| l.strip_prefix(&format!("{exe}\t")).and_then(|s| s.parse().ok()))).unwrap_or(20000);
            On { out: var("DEV_SPEC_PROBE_OUT"), root: var("DEV_SPEC_PROBE_ROOT").and_then(|r| fs::canonicalize(r).ok()), plan, exe, wait }
        })
    }
    fn test() -> String { thread::current().name().filter(|n| *n != "main").unwrap_or("").to_string() }
    pub(crate) fn broken() -> i64 {
        thread_local! { static ACTIVE: Cell<i64> = const { Cell::new(-2) }; }
        ACTIVE.try_with(|a| {
            if a.get() == -2 { let (o, n) = (on(), test()); a.set(o.plan.as_ref().and_then(|p| p.iter().find(|(f, t, _)| *f == o.exe && *t == n)).map_or(-1, |(_, _, i)| *i)); if a.get() > 0 { watch(n); } }
            a.get()
        }).unwrap_or(-1)
    }
    pub(crate) fn note(kind: &str, what: &str) { note_of(kind, &test(), what); }
    fn note_of(kind: &str, test: &str, what: &str) {
        let Some(dir) = &on().out else { return };
        let name = format!("{dir}/hits-{}-{:?}.tsv", process::id(), thread::current().id()).replace(['(', ')'], "");
        if let Ok(mut f) = fs::OpenOptions::new().create(true).append(true).open(name) { let _ = writeln!(f, "{kind}{}\t{}\t{}", on().exe, test, what.replace(['\n', '\r', '\t'], " ")); }
    }
    // A test with a place broken may wait for ever, and hold every test after it: it is written down and the program ends (runners.js runs the others again).
    fn watch(name: String) {
        static LIST: Mutex<Vec<(String, Instant)>> = Mutex::new(Vec::new());
        static EYE: Once = Once::new();
        struct Over(String);
        impl Drop for Over { fn drop(&mut self) { if let Ok(mut l) = LIST.lock() { l.retain(|(n, _)| *n != self.0); } } }
        thread_local! { static MINE: RefCell<Option<Over>> = const { RefCell::new(None) }; }
        if let Ok(mut l) = LIST.lock() { l.push((name.clone(), Instant::now())); }
        let _ = MINE.try_with(|m| m.replace(Some(Over(name))));
        EYE.call_once(|| { thread::spawn(|| loop {
            thread::sleep(Duration::from_millis(200));
            let late: Vec<String> = LIST.lock().map(|l| l.iter().filter(|(_, t)| t.elapsed().as_millis() as u64 > on().wait).map(|(n, _)| n.clone()).collect()).unwrap_or_default();
            if !late.is_empty() { for n in &late { note_of("?", n, "did not end"); } process::exit(101); }
        }); });
    }
    fn refuse(what: &str) -> io::Error { note("!", what); io::Error::new(io::ErrorKind::PermissionDenied, format!("dev-spec: refused while the tests are reviewed: {what}")) }
    // The nearest folder that exists, its links followed, is inside the review's own.
    fn inside(p: &Path) -> io::Result<()> {
        let o = on();
        if o.out.is_none() { return Ok(()); }
        let full = std::path::absolute(p).unwrap_or_else(|_| p.to_path_buf());
        let mut flat = PathBuf::new();
        for c in full.components() { if c == Component::ParentDir { flat.pop(); } else if c != Component::CurDir { flat.push(c); } }
        let near = flat.ancestors().find_map(|a| fs::canonicalize(a).ok());
        match (&o.root, near) { (Some(r), Some(n)) if n.starts_with(r) => Ok(()), _ => Err(refuse(&format!("change {}", p.display()))) }
    }
    // What this function would change can't be seen. A thread with no test's name may work for one with a place broken.
    pub(crate) fn opens() {
        thread_local! { static SAID: Cell<bool> = const { Cell::new(false) }; }
        let o = on();
        if o.out.is_none() { return; }
        if !SAID.try_with(|s| s.replace(true)).unwrap_or(false) { note("!", "opens files or connections its own way"); }
        if o.plan.is_some() && (broken() > 0 || test().is_empty()) { panic!("dev-spec: refused while the tests are reviewed: a way out with a place broken"); }
    }
    pub(crate) struct Options { o: fs::OpenOptions, changes: bool }
    pub(crate) fn options() -> Options { Options { o: fs::OpenOptions::new(), changes: false } }
    impl Options {
        pub(crate) fn read(&mut self, b: bool) -> &mut Self { self.o.read(b); self }
        pub(crate) fn write(&mut self, b: bool) -> &mut Self { self.changes |= b; self.o.write(b); self }
        pub(crate) fn append(&mut self, b: bool) -> &mut Self { self.changes |= b; self.o.append(b); self }
        pub(crate) fn truncate(&mut self, b: bool) -> &mut Self { self.changes |= b; self.o.truncate(b); self }
        pub(crate) fn create(&mut self, b: bool) -> &mut Self { self.changes |= b; self.o.create(b); self }
        pub(crate) fn create_new(&mut self, b: bool) -> &mut Self { self.changes |= b; self.o.create_new(b); self }
        pub(crate) fn open<P: AsRef<Path>>(&self, p: P) -> io::Result<fs::File> { if self.changes { inside(p.as_ref())?; } self.o.open(p) }
    }
    pub(crate) fn write<P: AsRef<Path>, C: AsRef<[u8]>>(p: P, c: C) -> io::Result<()> { inside(p.as_ref())?; fs::write(p, c) }
    pub(crate) fn remove_file<P: AsRef<Path>>(p: P) -> io::Result<()> { inside(p.as_ref())?; fs::remove_file(p) }
    pub(crate) fn remove_dir<P: AsRef<Path>>(p: P) -> io::Result<()> { inside(p.as_ref())?; fs::remove_dir(p) }
    pub(crate) fn remove_dir_all<P: AsRef<Path>>(p: P) -> io::Result<()> { inside(p.as_ref())?; fs::remove_dir_all(p) }
    pub(crate) fn create_dir<P: AsRef<Path>>(p: P) -> io::Result<()> { inside(p.as_ref())?; fs::create_dir(p) }
    pub(crate) fn create_dir_all<P: AsRef<Path>>(p: P) -> io::Result<()> { inside(p.as_ref())?; fs::create_dir_all(p) }
    pub(crate) fn create<P: AsRef<Path>>(p: P) -> io::Result<fs::File> { inside(p.as_ref())?; fs::File::create(p) }
    pub(crate) fn create_new<P: AsRef<Path>>(p: P) -> io::Result<fs::File> { inside(p.as_ref())?; fs::File::create_new(p) }
    pub(crate) fn rename<P: AsRef<Path>, Q: AsRef<Path>>(a: P, b: Q) -> io::Result<()> { inside(a.as_ref())?; inside(b.as_ref())?; fs::rename(a, b) }
    pub(crate) fn copy<P: AsRef<Path>, Q: AsRef<Path>>(a: P, b: Q) -> io::Result<u64> { inside(b.as_ref())?; fs::copy(a, b) }
    pub(crate) fn hard_link<P: AsRef<Path>, Q: AsRef<Path>>(a: P, b: Q) -> io::Result<()> { inside(a.as_ref())?; inside(b.as_ref())?; fs::hard_link(a, b) }
    pub(crate) fn command<S: AsRef<std::ffi::OsStr>>(s: S) -> process::Command {
        let o = on();
        if o.out.is_some() {
            note("!", &format!("start {}", s.as_ref().to_string_lossy()));
            if o.plan.is_some() && (broken() > 0 || test().is_empty()) { panic!("dev-spec: refused while the tests are reviewed: a program"); }
        }
        process::Command::new(s)
    }
}
